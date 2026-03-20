#!/usr/bin/env python3
"""
Gesture Recognition Service using the Kaggle-trained model
"""

from flask import Flask, request, jsonify
import tensorflow as tf
import numpy as np
from PIL import Image
import os
import json

app = Flask(__name__)

# Configuration
MODEL_PATH = os.path.join(os.path.dirname(__file__), '../ml-training/models/best_model.h5')
CLASS_INDICES_PATH = os.path.join(os.path.dirname(__file__), '../ml-training/models/class_indices.json')

# Load model and class indices
model = None
class_indices = None
index_to_class = None

def load_model():
    global model, class_indices, index_to_class
    
    if model is not None:
        return model
    
    try:
        # Load class indices
        with open(CLASS_INDICES_PATH, 'r') as f:
            class_indices = json.load(f)
        index_to_class = {v: k for k, v in class_indices.items()}
        print(f"✅ Loaded {len(class_indices)} gesture classes: {list(class_indices.keys())}")
        
        # Load Keras model
        model = tf.keras.models.load_model(MODEL_PATH)
        print(f"✅ Loaded gesture recognition model from {MODEL_PATH}")
        print(f"   Input shape: {model.input_shape}")
        print(f"   Output shape: {model.output_shape}")
        
        return model
    except Exception as e:
        print(f"❌ Error loading model: {e}")
        raise e

def preprocess_image(image_path):
    """Preprocess image for model inference"""
    img = Image.open(image_path)
    img = img.convert('RGB')
    img = img.resize((224, 224))
    
    # Convert to numpy array and normalize
    img_array = np.array(img) / 255.0
    img_array = np.expand_dims(img_array, axis=0)
    
    return img_array

@app.route('/health', methods=['GET'])
def health_check():
    return jsonify({
        'status': 'healthy',
        'service': 'gesture-recognition',
        'model_loaded': model is not None,
        'classes': list(class_indices.keys()) if class_indices else []
    })

@app.route('/predict', methods=['POST'])
def predict_gesture():
    """
    Predict gesture from an image
    
    Request: { "image_path": "/path/to/image.jpg" }
    Response: {
        "success": true,
        "prediction": "peace_sign",
        "confidence": 0.95,
        "all_predictions": [...]
    }
    """
    try:
        data = request.json
        image_path = data.get('image_path')
        
        if not image_path or not os.path.exists(image_path):
            return jsonify({
                'success': False,
                'error': f'Image not found: {image_path}'
            }), 400
        
        # Preprocess image
        img_array = preprocess_image(image_path)
        
        # Run prediction
        predictions = model.predict(img_array, verbose=0)[0]
        
        # Get all predictions sorted by confidence
        all_predictions = []
        for idx, conf in enumerate(predictions):
            gesture = index_to_class.get(idx, f'class_{idx}')
            all_predictions.append({
                'gesture': gesture,
                'confidence': float(conf),
                'index': idx
            })
        
        all_predictions.sort(key=lambda x: x['confidence'], reverse=True)
        
        top_prediction = all_predictions[0]
        
        preds_str = ', '.join([f"{p['gesture']}({p['confidence']*100:.1f}%)" for p in all_predictions[:3]])
        print(f"🔍 Prediction: {top_prediction['gesture']} ({top_prediction['confidence']*100:.1f}%)")
        print(f"   Top 3: {preds_str}")
        
        return jsonify({
            'success': True,
            'prediction': top_prediction['gesture'],
            'confidence': top_prediction['confidence'],
            'all_predictions': all_predictions[:5]
        })
        
    except Exception as e:
        print(f"❌ Prediction error: {e}")
        return jsonify({
            'success': False,
            'error': str(e)
        }), 500

@app.route('/verify', methods=['POST'])
def verify_gesture():
    """
    Verify if the gesture matches the required gesture
    
    Request: {
        "image_path": "/path/to/image.jpg",
        "required_gesture": "peace_sign",
        "threshold": 0.5
    }
    """
    try:
        data = request.json
        image_path = data.get('image_path')
        required_gesture = data.get('required_gesture', '').lower()
        threshold = data.get('threshold', 0.5)
        
        if not image_path or not os.path.exists(image_path):
            return jsonify({
                'success': False,
                'error': f'Image not found: {image_path}'
            }), 400
        
        # Gesture mapping (ASL letters to gesture names)
        gesture_mapping = {
            'v': 'peace_sign',
            'a': 'thumbs_up',  # or fist_bump
            'b': 'open_palm',
            'f': 'ok_sign',
            'y': 'shaka',
            'l': 'rock_on',  # L shape similar
            'w': 'peace_sign',  # three fingers
            'c': 'ok_sign',  # curved hand
            'peace_sign': 'peace_sign',
            'thumbs_up': 'thumbs_up',
            'ok_sign': 'ok_sign',
            'open_palm': 'open_palm',
            'shaka': 'shaka',
            'rock_on': 'rock_on',
            'fist': 'fist_bump',
            'namaste': 'namaste',
            'clapping': 'clapping'
        }
        
        mapped_gesture = gesture_mapping.get(required_gesture, required_gesture)
        
        # Preprocess and predict
        img_array = preprocess_image(image_path)
        predictions = model.predict(img_array, verbose=0)[0]
        
        # Get all predictions
        all_predictions = []
        for idx, conf in enumerate(predictions):
            gesture = index_to_class.get(idx, f'class_{idx}')
            all_predictions.append({
                'gesture': gesture,
                'confidence': float(conf),
                'index': idx
            })
        
        all_predictions.sort(key=lambda x: x['confidence'], reverse=True)
        top_prediction = all_predictions[0]
        
        # Check if the required gesture matches
        is_match = (
            top_prediction['gesture'] == mapped_gesture or
            top_prediction['gesture'] == required_gesture
        )
        meets_threshold = top_prediction['confidence'] >= threshold
        
        # STRICT: Only accept if TOP prediction matches AND meets threshold
        # No lenient "in top 3" fallback - this was causing false positives
        success = is_match and meets_threshold
        
        print(f"🔍 Gesture Verification:")
        print(f"   Required: {required_gesture} (mapped: {mapped_gesture})")
        print(f"   Predicted: {top_prediction['gesture']} ({top_prediction['confidence']*100:.1f}%)")
        print(f"   Match: {is_match}, Threshold met: {meets_threshold}, Success: {success}")
        
        return jsonify({
            'success': success,
            'predicted': top_prediction['gesture'],
            'required': required_gesture,
            'confidence': top_prediction['confidence'],
            'threshold': threshold,
            'all_predictions': all_predictions[:5]
        })
        
    except Exception as e:
        print(f"❌ Verification error: {e}")
        return jsonify({
            'success': False,
            'error': str(e)
        }), 500

if __name__ == '__main__':
    # Load model on startup
    load_model()
    
    port = int(os.getenv('GESTURE_SERVICE_PORT', 5001))
    print(f"🚀 Starting Gesture Recognition Service on port {port}")
    app.run(host='0.0.0.0', port=port, debug=os.getenv('FLASK_ENV') == 'development')
