const { POI, Quest, sequelize } = require('../models');

async function createTestLocation() {
  try {
    await sequelize.authenticate();
    console.log('Connected to database');
    
    // Check if POI exists
    let poi = await POI.findOne({ where: { name: 'Test Challenge Zone' } });
    
    if (!poi) {
      poi = await POI.create({
        name: 'Test Challenge Zone',
        description: 'Test location for gesture challenges',
        category: 'entertainment',
        location: { type: 'Point', coordinates: [74.846880, 13.062396] },
        city: 'Mangalore',
        country: 'India',
        address: 'Test Location',
        verificationRadius: 100,
        isActive: true
      });
      console.log('Created Test Challenge Zone POI with ID:', poi.id);
    } else {
      console.log('Test Challenge Zone POI already exists with ID:', poi.id);
    }
    
    // Check if quest exists
    let quest = await Quest.findOne({ where: { title: 'Test Challenge Zone' } });
    
    if (!quest) {
      quest = await Quest.create({
        title: 'Test Challenge Zone',
        poiId: poi.id,
        description: 'Show the peace sign at the Test Challenge Zone!',
        type: 'challenge',
        difficulty: 'easy',
        basePoints: 100,
        gestureChallenge: true,
        requiredGesture: 'peace_sign',
        challengePoints: 50,
        challengeRadius: 100,
        latitude: 13.062396,
        longitude: 74.846880,
        requirements: 'Show peace sign gesture',
        referenceImage: '/gesture-challenge.jpg',
        isActive: true
      });
      console.log('Created Test Challenge Zone quest with ID:', quest.id);
    } else {
      console.log('Test Challenge Zone quest already exists with ID:', quest.id);
    }
    
    // Count total quests
    const count = await Quest.count();
    console.log('Total quests in database:', count);
    
    await sequelize.close();
    process.exit(0);
  } catch (error) {
    console.error('Error:', error.message);
    console.error(error.stack);
    process.exit(1);
  }
}

createTestLocation();
