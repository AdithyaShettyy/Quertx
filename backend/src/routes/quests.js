const express = require('express');
const { Quest, POI, Submission, User } = require('../models');
const { auth } = require('../middleware/auth');
const { isWithinRadius, isValidCoordinates } = require('../utils/geolocation');
const { verifyGesture } = require('../utils/gestureRecognition');
const multer = require('multer');
const path = require('path');
const fs = require('fs').promises;

const router = express.Router();

// Configure multer for photo uploads
const storage = multer.diskStorage({
  destination: async (req, file, cb) => {
    const uploadDir = path.join(__dirname, '../../uploads/gestures');
    await fs.mkdir(uploadDir, { recursive: true });
    cb(null, uploadDir);
  },
  filename: (req, file, cb) => {
    const uniqueName = `${Date.now()}-${Math.random().toString(36).substr(2, 9)}${path.extname(file.originalname)}`;
    cb(null, uniqueName);
  }
});

const upload = multer({
  storage,
  limits: { fileSize: 10 * 1024 * 1024 }, // 10MB limit
  fileFilter: (req, file, cb) => {
    const allowedTypes = ['image/jpeg', 'image/jpg', 'image/png'];
    if (allowedTypes.includes(file.mimetype)) {
      cb(null, true);
    } else {
      cb(new Error('Invalid file type. Only JPEG and PNG allowed.'));
    }
  }
});

// Get all active quests
router.get('/', async (req, res) => {
  try {
    const { difficulty, type, poiId } = req.query;
    const whereClause = { isActive: true };

    if (difficulty) whereClause.difficulty = difficulty;
    if (type) whereClause.type = type;
    if (poiId) whereClause.poiId = poiId;

    const quests = await Quest.findAll({
      where: whereClause,
      include: [
        {
          model: POI,
          as: 'poi'
        }
      ],
      order: [['createdAt', 'DESC']]
    });

    res.json(quests);
  } catch (error) {
    console.error('Get quests error:', error);
    res.status(500).json({ error: 'Failed to fetch quests' });
  }
});

// Get quest by ID
router.get('/:id', auth, async (req, res) => {
  try {
    const quest = await Quest.findByPk(req.params.id, {
      include: [
        {
          model: POI,
          as: 'poi'
        }
      ]
    });

    if (!quest) {
      return res.status(404).json({ error: 'Quest not found' });
    }

    // Check if user has completed this quest
    const userSubmission = await Submission.findOne({
      where: {
        userId: req.user.id,
        questId: quest.id,
        verificationStatus: 'approved'
      }
    });

    res.json({
      quest,
      completed: !!userSubmission,
      userSubmission
    });
  } catch (error) {
    console.error('Get quest error:', error);
    res.status(500).json({ error: 'Failed to fetch quest' });
  }
});

// Get quest leaderboard
router.get('/:id/leaderboard', auth, async (req, res) => {
  try {
    const limit = parseInt(req.query.limit) || 10;

    const topSubmissions = await Submission.findAll({
      where: {
        questId: req.params.id,
        verificationStatus: 'approved'
      },
      include: [
        {
          model: require('../models').User,
          as: 'user',
          attributes: ['id', 'username', 'displayName', 'avatar']
        }
      ],
      order: [
        ['pointsAwarded', 'DESC'],
        ['verificationScore', 'DESC'],
        ['createdAt', 'ASC']
      ],
      limit
    });

    res.json(topSubmissions);
  } catch (error) {
    console.error('Get quest leaderboard error:', error);
    res.status(500).json({ error: 'Failed to fetch leaderboard' });
  }
});

// Verify gesture challenge
// Verify gesture challenge
router.post('/:id/verify-gesture', auth, async (req, res) => {
  let uploadedFilePath = null;
  const tempDir = path.join(__dirname, '../../uploads/gestures');
  
  try {
    let { latitude, longitude, photo } = req.body;

    // Handle both FormData (with file upload) and JSON (with base64) formats
    let photoPath;
    
    if (req.file) {
      // FormData with file upload
      photoPath = req.file.path;
      uploadedFilePath = photoPath;
    } else if (photo && photo.startsWith('data:image')) {
      // Base64 encoded image from JSON
      const base64Data = photo.split(',')[1];
      const imageBuffer = Buffer.from(base64Data, 'base64');
      
      // Save to temporary file
      await fs.mkdir(tempDir, { recursive: true });
      photoPath = path.join(tempDir, `gesture_${Date.now()}.jpg`);
      await fs.writeFile(photoPath, imageBuffer);
      uploadedFilePath = photoPath;
    } else {
      return res.status(400).json({ error: 'Photo is required (either as file upload or base64)' });
    }

    if (!latitude || !longitude) {
      if (uploadedFilePath) await fs.unlink(uploadedFilePath);
      return res.status(400).json({ error: 'GPS coordinates are required' });
    }

    const userLat = parseFloat(latitude);
    const userLon = parseFloat(longitude);

    if (!isValidCoordinates(userLat, userLon)) {
      await fs.unlink(uploadedFilePath);
      return res.status(400).json({ error: 'Invalid GPS coordinates' });
    }

    // Get quest
    const quest = await Quest.findByPk(req.params.id);
    if (!quest) {
      await fs.unlink(uploadedFilePath);
      return res.status(404).json({ error: 'Quest not found' });
    }

    if (!quest.gestureChallenge) {
      await fs.unlink(uploadedFilePath);
      return res.status(400).json({ error: 'This quest is not a gesture challenge' });
    }

    // Check if user already completed this quest
    const existingSubmission = await Submission.findOne({
      where: {
        userId: req.user.id,
        questId: quest.id,
        verificationStatus: 'approved'
      }
    });

    // Track if this is a redo (already completed before)
    const isRedo = !!existingSubmission;

    // TESTING MODE: Location verification disabled for testing
    // Verify location (anti-cheat)
    const locationCheck = isWithinRadius(
      userLat,
      userLon,
      quest.latitude,
      quest.longitude,
      quest.challengeRadius
    );

    // TESTING MODE: Skip radius check
    // if (!locationCheck.withinRadius) {
    //   await fs.unlink(uploadedFilePath);
    //   return res.status(403).json({
    //     error: 'You are too far from the quest location',
    //     distance: Math.round(locationCheck.distance),
    //     requiredRadius: locationCheck.radiusMeters,
    //     message: `You need to be within ${locationCheck.radiusMeters}m. You are ${Math.round(locationCheck.distance)}m away.`
    //   });
    // }

    // Run ML gesture recognition
    const gestureResult = await verifyGesture(
      uploadedFilePath,
      quest.requiredGesture,
      0.65 // 65% confidence threshold
    );

    // Award points if successful
    if (gestureResult.success) {
      const user = await User.findByPk(req.user.id);
      const basePointsValue = quest.basePoints + quest.challengePoints;
      
      // Only award points if this is not a redo
      const pointsAwarded = isRedo ? 0 : basePointsValue;
      
      if (!isRedo) {
        // Update user points only for first completion
        await user.increment('totalPoints', { by: pointsAwarded });
        await user.increment('weeklyPoints', { by: pointsAwarded });
      }

      // Create submission record (or update for redo)
      const submission = await Submission.create({
        userId: req.user.id,
        questId: quest.id,
        photoUrl: uploadedFilePath ? path.basename(uploadedFilePath) : 'base64_upload.jpg',
        captureLocation: {
          type: 'Point',
          coordinates: [userLon, userLat]
        },
        captureTimestamp: new Date(),
        verificationStatus: 'approved',
        pointsAwarded,
        verificationScore: gestureResult.confidence,
        verificationDetails: {
          gestureVerification: gestureResult,
          distance: locationCheck.distance,
          isRedo: isRedo
        }
      });

      // Update quest completion count only for first completion
      if (!isRedo) {
        await quest.increment('completionCount');
      }

      // Reload user to get updated points
      await user.reload();

      return res.json({
        success: true,
        message: isRedo ? 'Gesture challenge completed again! 🎉 (No points for redo)' : 'Gesture challenge completed! 🎉',
        pointsAwarded,
        isRedo,
        gestureResult,
        submission,
        newTotalPoints: user.totalPoints
      });
    } else {
      // Clean up failed attempt photo
      await fs.unlink(uploadedFilePath);

      return res.status(400).json({
        success: false,
        error: 'Gesture not recognized or incorrect',
        message: `Expected "${quest.requiredGesture}" but detected "${gestureResult.predicted}"`,
        gestureResult
      });
    }

  } catch (error) {
    console.error('Verify gesture error:', error);
    
    // Clean up uploaded file on error
    if (uploadedFilePath) {
      try {
        await fs.unlink(uploadedFilePath);
      } catch (unlinkError) {
        console.error('Error deleting file:', unlinkError);
      }
    }

    res.status(500).json({ 
      error: 'Failed to verify gesture',
      message: error.message 
    });
  }
});

module.exports = router;
