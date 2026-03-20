const { Quest, POI } = require('../models');

// Gestures that the Kaggle-trained model supports:
// peace_sign, thumbs_up, shaka, rock_on, ok_sign, fist_bump, open_palm, 
// fingers_crossed, clapping, namaste, arms_raised, flexing, standing, 
// jumping, sunglasses, hat, holding_phone

const gestureQuests = [
  // 1. Mangaladevi Temple
  {
    title: 'Mangaladevi Temple',
    poiName: 'Mangaladevi Temple',
    description: 'Show the namaste gesture at the sacred Mangaladevi Temple!',
    type: 'challenge',
    difficulty: 'easy',
    basePoints: 90,
    gestureChallenge: true,
    requiredGesture: 'namaste',
    challengePoints: 45,
    challengeRadius: 100,
    latitude: 12.8506,
    longitude: 74.8436,
    requirements: 'Show namaste (palms together)',
    isActive: true
  },
  // 2. Panambur Beach
  {
    title: 'Panambur Beach',
    poiName: 'Panambur Beach',
    description: 'Show the shaka (hang loose) sign at Panambur Beach!',
    type: 'challenge',
    difficulty: 'medium',
    basePoints: 90,
    gestureChallenge: true,
    requiredGesture: 'shaka',
    challengePoints: 45,
    challengeRadius: 100,
    latitude: 12.9350,
    longitude: 74.7920,
    requirements: 'Shaka sign (thumb and pinky out)',
    isActive: true
  },
  // 3. Kadri Manjunath Temple
  {
    title: 'Kadri Manjunath Temple',
    poiName: 'Kadri Manjunath Temple',
    description: 'Show an open palm at the historic Kadri Temple!',
    type: 'challenge',
    difficulty: 'easy',
    basePoints: 85,
    gestureChallenge: true,
    requiredGesture: 'open_palm',
    challengePoints: 40,
    challengeRadius: 100,
    latitude: 12.8794,
    longitude: 74.8512,
    requirements: 'Show open palm clearly',
    isActive: true
  },
  // 4. Sultan Battery
  {
    title: 'Sultan Battery',
    poiName: 'Sultan Battery',
    description: 'Show the fist bump gesture at the historic Sultan Battery!',
    type: 'challenge',
    difficulty: 'medium',
    basePoints: 95,
    gestureChallenge: true,
    requiredGesture: 'fist_bump',
    challengePoints: 50,
    challengeRadius: 100,
    latitude: 12.8558,
    longitude: 74.8223,
    requirements: 'Show a fist (closed hand)',
    isActive: true
  },
  // 5. St. Aloysius Chapel
  {
    title: 'St. Aloysius Chapel',
    poiName: 'St. Aloysius Chapel',
    description: 'Show the peace sign at St. Aloysius Chapel!',
    type: 'challenge',
    difficulty: 'easy',
    basePoints: 85,
    gestureChallenge: true,
    requiredGesture: 'peace_sign',
    challengePoints: 40,
    challengeRadius: 100,
    latitude: 12.8697,
    longitude: 74.8432,
    requirements: 'Show peace sign (V gesture)',
    isActive: true
  },
  // 6. Tannirbhavi Beach
  {
    title: 'Tannirbhavi Beach',
    poiName: 'Tannirbhavi Beach',
    description: 'Show the OK sign at Tannirbhavi Beach!',
    type: 'challenge',
    difficulty: 'easy',
    basePoints: 80,
    gestureChallenge: true,
    requiredGesture: 'ok_sign',
    challengePoints: 40,
    challengeRadius: 100,
    latitude: 12.9010,
    longitude: 74.7910,
    requirements: 'Make OK sign gesture',
    isActive: true
  },
  // 7. Pilikula Nisargadhama
  {
    title: 'Pilikula Nisargadhama',
    poiName: 'Pilikula Nisargadhama',
    description: 'Show the rock on gesture at Pilikula!',
    type: 'challenge',
    difficulty: 'medium',
    basePoints: 95,
    gestureChallenge: true,
    requiredGesture: 'rock_on',
    challengePoints: 50,
    challengeRadius: 100,
    latitude: 12.9127,
    longitude: 74.8890,
    requirements: 'Rock on sign (index and pinky extended)',
    isActive: true
  },
  // 8. Kudroli Gokarnath Temple
  {
    title: 'Kudroli Gokarnath Temple',
    poiName: 'Kudroli Gokarnath Temple',
    description: 'Show the clapping gesture at Kudroli Temple!',
    type: 'challenge',
    difficulty: 'medium',
    basePoints: 100,
    gestureChallenge: true,
    requiredGesture: 'clapping',
    challengePoints: 55,
    challengeRadius: 100,
    latitude: 12.8774,
    longitude: 74.8428,
    requirements: 'Show clapping hands',
    isActive: true
  },
  // 9. Someshwara Beach
  {
    title: 'Someshwara Beach',
    poiName: 'Someshwara Beach',
    description: 'Show the fingers crossed gesture at Someshwara Beach!',
    type: 'challenge',
    difficulty: 'hard',
    basePoints: 110,
    gestureChallenge: true,
    requiredGesture: 'fingers_crossed',
    challengePoints: 60,
    challengeRadius: 100,
    latitude: 12.7853,
    longitude: 74.8533,
    requirements: 'Cross your fingers for good luck!',
    isActive: true
  },
  // 10. Bejai Museum
  {
    title: 'Bejai Museum',
    poiName: 'Bejai Museum',
    description: 'Show the flexing gesture at Bejai Museum!',
    type: 'challenge',
    difficulty: 'medium',
    basePoints: 90,
    gestureChallenge: true,
    requiredGesture: 'flexing',
    challengePoints: 45,
    challengeRadius: 100,
    latitude: 12.8812,
    longitude: 74.8457,
    requirements: 'Flex your muscles!',
    isActive: true
  },
  // 11. Saripalla View Point
  {
    title: 'Saripalla View Point',
    poiName: 'Saripalla View Point',
    description: 'Show thumbs up at Saripalla View Point!',
    type: 'challenge',
    difficulty: 'medium',
    basePoints: 100,
    gestureChallenge: true,
    requiredGesture: 'thumbs_up',
    challengePoints: 50,
    challengeRadius: 100,
    latitude: 12.8698,
    longitude: 74.8430,
    requirements: 'Show clear thumbs up gesture',
    isActive: true
  },
  // 12. Kalakeri View Point
  {
    title: 'Kalakeri View Point',
    poiName: 'Kalakeri View Point',
    description: 'Show arms raised at Kalakeri View Point!',
    type: 'challenge',
    difficulty: 'easy',
    basePoints: 85,
    gestureChallenge: true,
    requiredGesture: 'arms_raised',
    challengePoints: 40,
    challengeRadius: 100,
    latitude: 12.8600,
    longitude: 74.8500,
    requirements: 'Raise both arms up!',
    isActive: true
  },
  // 13. Salumarada Thimmakka Tree Park
  {
    title: 'Salumarada Thimmakka Tree Park',
    poiName: 'Salumarada Thimmakka Tree Park',
    description: 'Show peace sign at the Tree Park!',
    type: 'challenge',
    difficulty: 'easy',
    basePoints: 80,
    gestureChallenge: true,
    requiredGesture: 'peace_sign',
    challengePoints: 35,
    challengeRadius: 100,
    latitude: 12.8700,
    longitude: 74.8600,
    requirements: 'Show peace sign',
    isActive: true
  },
  // 14. Thumbe Dam
  {
    title: 'Thumbe Dam',
    poiName: 'Thumbe Dam',
    description: 'Show jumping pose at Thumbe Dam!',
    type: 'challenge',
    difficulty: 'hard',
    basePoints: 120,
    gestureChallenge: true,
    requiredGesture: 'jumping',
    challengePoints: 65,
    challengeRadius: 100,
    latitude: 12.9200,
    longitude: 74.9100,
    requirements: 'Capture a jumping pose!',
    isActive: true
  },
  // 15. GoPro Mans View Point
  {
    title: 'GoPro Mans View Point',
    poiName: 'GoPro Mans View Point',
    description: 'Show holding phone gesture at GoPro View Point!',
    type: 'challenge',
    difficulty: 'easy',
    basePoints: 85,
    gestureChallenge: true,
    requiredGesture: 'holding_phone',
    challengePoints: 40,
    challengeRadius: 100,
    latitude: 12.8650,
    longitude: 74.8550,
    requirements: 'Hold your phone like taking a selfie!',
    isActive: true
  },
  // 16. Canara View Point
  {
    title: 'Canara View Point',
    poiName: 'Canara View Point',
    description: 'Show shaka sign at Canara View Point!',
    type: 'challenge',
    difficulty: 'medium',
    basePoints: 95,
    gestureChallenge: true,
    requiredGesture: 'shaka',
    challengePoints: 50,
    challengeRadius: 100,
    latitude: 12.8720,
    longitude: 74.8480,
    requirements: 'Show shaka/hang loose sign',
    isActive: true
  },
  // 17. Kalai View Point
  {
    title: 'Kalai View Point',
    poiName: 'Kalai View Point',
    description: 'Show thumbs up at Kalai View Point!',
    type: 'challenge',
    difficulty: 'medium',
    basePoints: 100,
    gestureChallenge: true,
    requiredGesture: 'thumbs_up',
    challengePoints: 50,
    challengeRadius: 100,
    latitude: 12.8750,
    longitude: 74.8352,
    requirements: 'Show thumbs up gesture',
    isActive: true
  },
  // 18. Seethanadi Nature Camp
  {
    title: 'Seethanadi Nature Camp',
    poiName: 'Seethanadi Nature Camp',
    description: 'Show standing pose at Seethanadi!',
    type: 'challenge',
    difficulty: 'easy',
    basePoints: 75,
    gestureChallenge: true,
    requiredGesture: 'standing',
    challengePoints: 35,
    challengeRadius: 100,
    latitude: 12.7500,
    longitude: 75.0500,
    requirements: 'Stand tall and proud!',
    isActive: true
  },
  // 19. Koodlutheertha Falls
  {
    title: 'Koodlutheertha Falls',
    poiName: 'Koodlutheertha Falls',
    description: 'Show rock on gesture at the Falls!',
    type: 'challenge',
    difficulty: 'medium',
    basePoints: 100,
    gestureChallenge: true,
    requiredGesture: 'rock_on',
    challengePoints: 55,
    challengeRadius: 100,
    latitude: 12.7600,
    longitude: 75.0600,
    requirements: 'Rock on at the falls!',
    isActive: true
  },
  // 20. Someshwara Wildlife Sanctuary
  {
    title: 'Someshwara Wildlife Sanctuary',
    poiName: 'Someshwara Wildlife Sanctuary',
    description: 'Show open palm at the Wildlife Sanctuary!',
    type: 'challenge',
    difficulty: 'medium',
    basePoints: 95,
    gestureChallenge: true,
    requiredGesture: 'open_palm',
    challengePoints: 50,
    challengeRadius: 100,
    latitude: 12.7700,
    longitude: 75.0400,
    requirements: 'Show open palm - peace to nature!',
    isActive: true
  },
  // 21. Jomlutheertha Falls
  {
    title: 'Jomlutheertha Falls',
    poiName: 'Jomlutheertha Falls',
    description: 'Show arms raised at Jomlutheertha Falls!',
    type: 'challenge',
    difficulty: 'medium',
    basePoints: 100,
    gestureChallenge: true,
    requiredGesture: 'arms_raised',
    challengePoints: 55,
    challengeRadius: 100,
    latitude: 12.7650,
    longitude: 75.0550,
    requirements: 'Raise your arms in celebration!',
    isActive: true
  },
  // 22. Chitrabhi Falls
  {
    title: 'Chitrabhi Falls',
    poiName: 'Chitrabhi Falls',
    description: 'Show clapping gesture at Chitrabhi Falls!',
    type: 'challenge',
    difficulty: 'medium',
    basePoints: 95,
    gestureChallenge: true,
    requiredGesture: 'clapping',
    challengePoints: 50,
    challengeRadius: 100,
    latitude: 12.7680,
    longitude: 75.0580,
    requirements: 'Give a round of applause to nature!',
    isActive: true
  },
  // 23. Chithrapura Beach
  {
    title: 'Chithrapura Beach',
    poiName: 'Chithrapura Beach',
    description: 'Show peace sign at Chithrapura Beach!',
    type: 'challenge',
    difficulty: 'easy',
    basePoints: 80,
    gestureChallenge: true,
    requiredGesture: 'peace_sign',
    challengePoints: 40,
    challengeRadius: 100,
    latitude: 12.7800,
    longitude: 74.8400,
    requirements: 'Peace out at the beach!',
    isActive: true
  },
  // 24. Stone Walk Chitrapura
  {
    title: 'Stone Walk Chitrapura',
    poiName: 'Stone Walk Chitrapura',
    description: 'Show flexing gesture at Stone Walk!',
    type: 'challenge',
    difficulty: 'medium',
    basePoints: 90,
    gestureChallenge: true,
    requiredGesture: 'flexing',
    challengePoints: 45,
    challengeRadius: 100,
    latitude: 12.7820,
    longitude: 74.8420,
    requirements: 'Show your strength!',
    isActive: true
  },
  // 25. Sahyadri College of Engineering
  {
    title: 'Sahyadri College of Engineering',
    poiName: 'Sahyadri College of Engineering',
    description: 'Show thumbs up at Sahyadri College!',
    type: 'challenge',
    difficulty: 'easy',
    basePoints: 85,
    gestureChallenge: true,
    requiredGesture: 'thumbs_up',
    challengePoints: 40,
    challengeRadius: 100,
    latitude: 12.7900,
    longitude: 74.9300,
    requirements: 'Thumbs up to education!',
    isActive: true
  },
  // 26. Mangalore Junction
  {
    title: 'Mangalore Junction',
    poiName: 'Mangalore Junction',
    description: 'Show namaste at Mangalore Junction!',
    type: 'challenge',
    difficulty: 'easy',
    basePoints: 75,
    gestureChallenge: true,
    requiredGesture: 'namaste',
    challengePoints: 35,
    challengeRadius: 100,
    latitude: 12.8667,
    longitude: 74.8431,
    requirements: 'Welcome travelers with namaste!',
    isActive: true
  },
  // 27. Test Location (Your Current Location)
  {
    title: 'Test Challenge Zone',
    poiName: 'Test Challenge Zone',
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
    isActive: true
  }
];

async function seedGestureChallengeQuests() {
  try {
    console.log('🌱 Seeding gesture challenge quests...');

    for (const questData of gestureQuests) {
      // Create or find POI for this quest
      let poi = await POI.findOne({
        where: { name: questData.poiName }
      });

      if (!poi) {
        poi = await POI.create({
          name: questData.poiName,
          description: `Complete gesture challenge at ${questData.poiName}!`,
          category: 'entertainment',
          location: {
            type: 'Point',
            coordinates: [questData.longitude, questData.latitude]
          },
          city: 'Mangalore',
          country: 'India',
          address: questData.poiName,
          verificationRadius: questData.challengeRadius,
          isActive: true
        });
        console.log(`✅ Created POI: ${questData.poiName}`);
      }

      // Set POI ID and reference data
      questData.poiId = poi.id;
      questData.referenceImage = '/gesture-challenge.jpg';
      questData.referenceMetadata = {
        type: 'gesture_challenge',
        gesture: questData.requiredGesture
      };
      
      // Remove poiName as it's not a Quest field
      delete questData.poiName;

      // Check if quest already exists
      const existingQuest = await Quest.findOne({
        where: { title: questData.title }
      });

      if (existingQuest) {
        await existingQuest.update(questData);
        console.log(`✅ Updated gesture quest: ${questData.title}`);
      } else {
        await Quest.create(questData);
        console.log(`✅ Created gesture quest: ${questData.title}`);
      }
    }

    console.log('🎉 Gesture challenge quests seeded successfully!');
    console.log(`📊 Total: ${gestureQuests.length} gesture quests`);
  } catch (error) {
    console.error('❌ Error seeding gesture quests:', error);
    throw error;
  }
}

// Run if executed directly
if (require.main === module) {
  const { sequelize } = require('../models');
  
  seedGestureChallengeQuests()
    .then(() => {
      console.log('✓ Done');
      process.exit(0);
    })
    .catch(error => {
      console.error('✗ Failed:', error);
      process.exit(1);
    });
}

module.exports = { seedGestureChallengeQuests };
