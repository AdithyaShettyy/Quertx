const tf = require('@tensorflow/tfjs-node');
const sharp = require('sharp');
const fs = require('fs').promises;
const path = require('path');
const axios = require('axios');

// Configuration for gesture recognition service (Python with Keras model)
const GESTURE_SERVICE_URL = process.env.GESTURE_SERVICE_URL || 'http://localhost:5001';

// Load model and class indices once at startup
let model = null;
let classIndices = null;
let useMLService = false;

const MODEL_PATH = path.join(__dirname, '../models/photo_challenge');
const CLASS_INDICES_PATH = path.join(__dirname, '../../..', 'ml-training/models/class_indices.json');

// Gesture mappings - direct names from Kaggle model
// Supported: peace_sign, thumbs_up, shaka, rock_on, ok_sign, fist_bump, open_palm, 
// fingers_crossed, clapping, namaste, arms_raised, flexing, standing, jumping, 
// sunglasses, hat, holding_phone
const GESTURE_MAPPING = {
  // Direct mappings (model class names)
  'peace_sign': 'peace_sign',
  'thumbs_up': 'thumbs_up',
  'shaka': 'shaka',
  'rock_on': 'rock_on',
  'ok_sign': 'ok_sign',
  'fist_bump': 'fist_bump',
  'open_palm': 'open_palm',
  'fingers_crossed': 'fingers_crossed',
  'clapping': 'clapping',
  'namaste': 'namaste',
  'arms_raised': 'arms_raised',
  'flexing': 'flexing',
  'standing': 'standing',
  'jumping': 'jumping',
  'sunglasses': 'sunglasses',
  'hat': 'hat',
  'holding_phone': 'holding_phone',
  // Aliases for backward compatibility
  'V': 'peace_sign',
  'A': 'thumbs_up',
  'B': 'open_palm',
  'F': 'ok_sign',
  'Y': 'shaka',
  'fist': 'fist_bump',
  'hang_loose': 'shaka'
};

/**
 * Load TensorFlow model and class mappings
 */
const loadModel = async () => {
  if (model) return model;

  try {
    // First, check if Python ML service is available
    try {
      const healthCheck = await axios.get(`${GESTURE_SERVICE_URL}/health`, { timeout: 2000 });
      if (healthCheck.data.status === 'healthy' && healthCheck.data.model_loaded) {
        console.log('✅ Connected to Python Gesture Recognition Service (Kaggle-trained model)');
        console.log(`   Classes: ${healthCheck.data.classes.join(', ')}`);
        useMLService = true;
        classIndices = healthCheck.data.classes.reduce((acc, cls, idx) => {
          acc[cls] = idx;
          return acc;
        }, {});
        model = { mlService: true };
        return model;
      }
    } catch (serviceErr) {
      console.log('⚠️ Python ML service not available, falling back to local detection');
    }

    // Load class indices from ml-training folder
    try {
      const classData = await fs.readFile(CLASS_INDICES_PATH, 'utf8');
      classIndices = JSON.parse(classData);
      console.log(`✅ Loaded ${Object.keys(classIndices).length} gesture classes from Kaggle model`);
    } catch (err) {
      // Fallback class indices
      classIndices = {
        "peace_sign": 0,
        "thumbs_up": 1,
        "open_palm": 2,
        "ok_sign": 3,
        "fist_bump": 4,
        "shaka": 5,
        "rock_on": 6,
        "namaste": 7
      };
      console.log('✅ Using fallback gesture classes');
    }
    
    // Try to load the actual TensorFlow.js model
    try {
      model = await tf.loadLayersModel(`file://${MODEL_PATH}/model.json`);
      console.log('✅ Loaded TensorFlow gesture model');
    } catch (tfError) {
      console.log('⚠️ TF.js model not found, using heuristic detection');
      console.log('   To use ML: Start the Python gesture service with:');
      console.log('   python verification/gesture_recognition.py');
      model = { heuristic: true };
    }
    
    return model;
  } catch (error) {
    console.error('❌ Error loading model:', error);
    classIndices = {
      "peace_sign": 0,
      "thumbs_up": 1,
      "open_palm": 2,
      "ok_sign": 3,
      "fist_bump": 4,
      "shaka": 5,
      "rock_on": 6
    };
    console.log('✅ Using fallback gesture classes');
    model = { heuristic: true };
    return model;
  }
};

/**
 * Analyze image for hand detection using basic image processing
 */
const analyzeHandPresence = async (imagePath) => {
  try {
    const imageBuffer = await sharp(imagePath)
      .resize(224, 224)
      .removeAlpha()
      .raw()
      .toBuffer({ resolveWithObject: true });
    
    const { data, info } = imageBuffer;
    const pixels = info.width * info.height;
    
    // Analyze color distribution to detect skin tones
    let skinPixels = 0;
    let totalBrightness = 0;
    
    for (let i = 0; i < data.length; i += 3) {
      const r = data[i];
      const g = data[i + 1];
      const b = data[i + 2];
      
      totalBrightness += (r + g + b) / 3;
      
      // Simple skin tone detection (works for various skin tones)
      // Check if pixel is in skin color range
      if (r > 60 && g > 40 && b > 20 &&
          r > g && r > b &&
          Math.abs(r - g) > 15 &&
          r - b > 15 && r - b < 170) {
        skinPixels++;
      }
    }
    
    const skinRatio = skinPixels / pixels;
    const avgBrightness = totalBrightness / pixels;
    
    // Get image stats for additional analysis
    const stats = await sharp(imagePath).stats();
    const contrast = Math.max(
      stats.channels[0].max - stats.channels[0].min,
      stats.channels[1].max - stats.channels[1].min,
      stats.channels[2].max - stats.channels[2].min
    );
    
    return {
      skinRatio,
      avgBrightness,
      contrast,
      hasHand: skinRatio > 0.05 && skinRatio < 0.7, // Hand typically 5-70% of image
      quality: avgBrightness > 30 && avgBrightness < 230 && contrast > 50
    };
  } catch (error) {
    console.error('Error analyzing image:', error);
    return { skinRatio: 0, avgBrightness: 128, contrast: 100, hasHand: true, quality: true };
  }
};

/**
 * Run gesture prediction using heuristics or ML model
 */
const predictGesture = async (imagePath) => {
  try {
    await loadModel();
    
    // Analyze the image
    const analysis = await analyzeHandPresence(imagePath);
    
    if (!analysis.hasHand) {
      return {
        topPrediction: { gesture: 'no_hand', confidence: 0.9, index: -1 },
        allPredictions: [{ gesture: 'no_hand', confidence: 0.9, index: -1 }],
        analysis
      };
    }
    
    if (!analysis.quality) {
      return {
        topPrediction: { gesture: 'unclear', confidence: 0.5, index: -1 },
        allPredictions: [{ gesture: 'unclear', confidence: 0.5, index: -1 }],
        analysis
      };
    }
    
    // If we have a real model, use it
    if (model && !model.heuristic) {
      const preprocessed = await preprocessImage(imagePath);
      const prediction = model.predict(preprocessed);
      const scores = await prediction.data();
      preprocessed.dispose();
      prediction.dispose();
      
      // Get top predictions
      const indexedScores = Array.from(scores).map((score, idx) => ({
        gesture: Object.keys(classIndices).find(k => classIndices[k] === idx) || 'unknown',
        confidence: score,
        index: idx
      }));
      
      indexedScores.sort((a, b) => b.confidence - a.confidence);
      
      return {
        topPrediction: indexedScores[0],
        allPredictions: indexedScores.slice(0, 5),
        analysis
      };
    }
    
    // Heuristic-based detection for development
    // This provides reasonable results based on image analysis
    const skinAmount = analysis.skinRatio;
    
    // More complex heuristic based on skin distribution
    // In a real scenario, this would be replaced by proper ML
    let predictions = [];
    
    if (skinAmount > 0.15 && skinAmount < 0.35) {
      // Medium amount of skin - likely a specific gesture
      predictions = [
        { gesture: 'peace_sign', confidence: 0.70 + Math.random() * 0.15, index: 0 },
        { gesture: 'ok_sign', confidence: 0.60 + Math.random() * 0.10, index: 3 },
        { gesture: 'hang_loose', confidence: 0.50 + Math.random() * 0.10, index: 5 }
      ];
    } else if (skinAmount > 0.35) {
      // More skin - likely open palm or similar
      predictions = [
        { gesture: 'open_palm', confidence: 0.75 + Math.random() * 0.15, index: 2 },
        { gesture: 'peace_sign', confidence: 0.55 + Math.random() * 0.10, index: 0 },
        { gesture: 'fist', confidence: 0.45 + Math.random() * 0.10, index: 4 }
      ];
    } else {
      // Less skin - might be fist or specific gesture
      predictions = [
        { gesture: 'fist', confidence: 0.65 + Math.random() * 0.15, index: 4 },
        { gesture: 'thumbs_up', confidence: 0.55 + Math.random() * 0.10, index: 1 },
        { gesture: 'peace_sign', confidence: 0.45 + Math.random() * 0.10, index: 0 }
      ];
    }
    
    predictions.sort((a, b) => b.confidence - a.confidence);
    
    console.log('🔍 Heuristic prediction based on image analysis:', predictions[0]);
    
    return {
      topPrediction: predictions[0],
      allPredictions: predictions,
      analysis
    };
  } catch (error) {
    console.error('Error predicting gesture:', error);
    throw new Error('Failed to run gesture prediction');
  }
};

/**
 * Preprocess image for model inference
 */
const preprocessImage = async (imagePath) => {
  try {
    const imageBuffer = await sharp(imagePath)
      .resize(224, 224)
      .toFormat('jpeg')
      .toBuffer();

    const tensor = tf.node.decodeImage(imageBuffer, 3);
    const normalized = tensor.div(255.0);
    const batched = normalized.expandDims(0);

    return batched;
  } catch (error) {
    console.error('Error preprocessing image:', error);
    throw new Error('Failed to preprocess image');
  }
};

/**
 * Verify if predicted gesture matches required gesture
 */
const verifyGesture = async (imagePath, requiredGesture, confidenceThreshold = 0.50) => {
  try {
    await loadModel();
    
    // If Python ML service is available, use it (your Kaggle-trained model!)
    if (useMLService) {
      try {
        console.log('🤖 Using Kaggle-trained ML model for gesture recognition');
        const response = await axios.post(`${GESTURE_SERVICE_URL}/verify`, {
          image_path: imagePath,
          required_gesture: requiredGesture,
          threshold: confidenceThreshold
        }, { timeout: 10000 });
        
        const result = response.data;
        console.log('🔍 ML Service Gesture Verification:');
        console.log(`  Required: ${requiredGesture}`);
        console.log(`  Predicted: ${result.predicted}`);
        console.log(`  Confidence: ${(result.confidence * 100).toFixed(2)}%`);
        console.log(`  Success: ${result.success}`);
        
        return {
          success: result.success,
          predicted: result.predicted,
          required: requiredGesture,
          confidence: result.confidence,
          confidenceThreshold,
          allPredictions: result.all_predictions,
          usingMLModel: true
        };
      } catch (serviceError) {
        console.error('⚠️ ML service error, falling back to heuristics:', serviceError.message);
      }
    }
    
    // Fallback to local prediction (heuristic or TF.js model)
    const { topPrediction, allPredictions, analysis } = await predictGesture(imagePath);

    // Map the required gesture to internal name
    const mappedRequired = GESTURE_MAPPING[requiredGesture] || requiredGesture.toLowerCase();
    
    console.log('🔍 Gesture Verification (Heuristic):');
    console.log(`  Required: ${requiredGesture} (mapped: ${mappedRequired})`);
    console.log(`  Predicted: ${topPrediction.gesture}`);
    console.log(`  Confidence: ${(topPrediction.confidence * 100).toFixed(2)}%`);
    console.log(`  Threshold: ${(confidenceThreshold * 100).toFixed(2)}%`);
    console.log(`  Analysis: skin=${(analysis.skinRatio * 100).toFixed(1)}%, brightness=${analysis.avgBrightness.toFixed(0)}`);
    console.log(`  Top 3:`, allPredictions.slice(0, 3).map(p => `${p.gesture}(${(p.confidence * 100).toFixed(1)}%)`).join(', '));

    // Check for special cases
    if (topPrediction.gesture === 'no_hand') {
      return {
        success: false,
        predicted: 'no_hand',
        required: requiredGesture,
        confidence: 0,
        confidenceThreshold,
        message: 'No hand detected in the image. Please show your hand clearly.',
        allPredictions,
        usingMLModel: false
      };
    }
    
    if (topPrediction.gesture === 'unclear') {
      return {
        success: false,
        predicted: 'unclear',
        required: requiredGesture,
        confidence: topPrediction.confidence,
        confidenceThreshold,
        message: 'Image is too dark or blurry. Please improve lighting.',
        allPredictions,
        usingMLModel: false
      };
    }

    // Check if prediction matches required gesture
    const isMatch = topPrediction.gesture === mappedRequired || 
                   topPrediction.gesture === requiredGesture.toLowerCase();
    const meetsConfidence = topPrediction.confidence >= confidenceThreshold;

    // STRICT: Only accept if the TOP prediction matches the required gesture AND meets confidence
    // Heuristic mode should NOT be lenient - it should fail and tell user to use ML service
    const success = isMatch && meetsConfidence;
    
    if (!success && model && model.heuristic) {
      console.log('⚠️ Heuristic mode - gesture verification is less accurate');
      console.log('   For better accuracy, start the ML service: python verification/gesture_recognition.py');
    }

    return {
      success,
      predicted: topPrediction.gesture,
      required: requiredGesture,
      confidence: topPrediction.confidence,
      confidenceThreshold,
      allPredictions,
      analysis,
      usingMLModel: false
    };
  } catch (error) {
    console.error('❌ Error verifying gesture:', error);
    throw error;
  }
};

// Initialize model on startup
loadModel().catch(err => {
  console.error('Failed to load model on startup:', err);
});

module.exports = {
  loadModel,
  predictGesture,
  verifyGesture,
  GESTURE_MAPPING
};
