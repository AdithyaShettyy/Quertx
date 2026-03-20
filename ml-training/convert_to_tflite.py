"""
Convert trained Keras model to TensorFlow Lite format for mobile deployment
"""

import tensorflow as tf
from pathlib import Path
import json

def convert_to_tflite(model_path='models/photo_challenge_model.h5', 
                     output_path='models/photo_challenge.tflite',
                     quantize=True):
    """
    Convert Keras model to TensorFlow Lite
    
    Args:
        model_path: Path to Keras .h5 model
        output_path: Path to save .tflite model
        quantize: Whether to quantize model (reduces size)
    """
    
    print(f"Loading model from {model_path}...")
    model = tf.keras.models.load_model(model_path)
    
    print("Converting to TensorFlow Lite...")
    converter = tf.lite.TFLiteConverter.from_keras_model(model)
    
    if quantize:
        # Optimize model size with quantization
        print("Applying quantization...")
        converter.optimizations = [tf.lite.Optimize.DEFAULT]
        converter.target_spec.supported_types = [tf.float16]
    
    tflite_model = converter.convert()
    
    # Save model
    print(f"Saving TFLite model to {output_path}...")
    Path(output_path).write_bytes(tflite_model)
    
    # Print size comparison
    original_size = Path(model_path).stat().st_size / (1024 * 1024)
    tflite_size = len(tflite_model) / (1024 * 1024)
    
    print(f"\n✅ Conversion complete!")
    print(f"Original model size: {original_size:.2f} MB")
    print(f"TFLite model size: {tflite_size:.2f} MB")
    print(f"Size reduction: {((original_size - tflite_size) / original_size * 100):.1f}%")
    
    return tflite_model

def test_tflite_model(tflite_path='models/photo_challenge.tflite',
                      class_indices_path='models/class_indices.json'):
    """Test TFLite model inference"""
    
    print(f"\nTesting TFLite model from {tflite_path}...")
    
    # Load TFLite model
    interpreter = tf.lite.Interpreter(model_path=tflite_path)
    interpreter.allocate_tensors()
    
    # Get input and output details
    input_details = interpreter.get_input_details()
    output_details = interpreter.get_output_details()
    
    print("\nModel Input Details:")
    print(f"  Shape: {input_details[0]['shape']}")
    print(f"  Type: {input_details[0]['dtype']}")
    
    print("\nModel Output Details:")
    print(f"  Shape: {output_details[0]['shape']}")
    print(f"  Type: {output_details[0]['dtype']}")
    
    # Load class names
    with open(class_indices_path, 'r') as f:
        class_indices = json.load(f)
    
    # Reverse mapping (index -> name)
    idx_to_class = {v: k for k, v in class_indices.items()}
    print(f"\nClasses: {list(class_indices.keys())}")
    
    # Test with random input
    import numpy as np
    input_shape = input_details[0]['shape']
    test_input = np.random.rand(*input_shape).astype(np.float32)
    
    interpreter.set_tensor(input_details[0]['index'], test_input)
    interpreter.invoke()
    
    output = interpreter.get_tensor(output_details[0]['index'])
    predicted_idx = np.argmax(output[0])
    confidence = output[0][predicted_idx]
    
    print(f"\n✅ Test inference successful!")
    print(f"Random test prediction: {idx_to_class[predicted_idx]} ({confidence*100:.2f}%)")

def main():
    print("=== TensorFlow Lite Model Conversion ===\n")
    
    # Check if model exists
    model_path = 'models/photo_challenge_model.h5'
    if not Path(model_path).exists():
        print(f"❌ Error: Model not found at {model_path}")
        print("Please run train_model.py first!")
        return
    
    # Convert model
    convert_to_tflite(
        model_path=model_path,
        output_path='models/photo_challenge.tflite',
        quantize=True
    )
    
    # Test converted model
    test_tflite_model(
        tflite_path='models/photo_challenge.tflite',
        class_indices_path='models/class_indices.json'
    )
    
    print("\n📱 Model ready for mobile deployment!")
    print("\nNext steps:")
    print("1. Copy models/photo_challenge.tflite to mobile/assets/")
    print("2. Copy models/class_indices.json to mobile/assets/")
    print("3. Install @tensorflow/tfjs-react-native in mobile app")
    print("4. Implement photo verification component")

if __name__ == '__main__':
    main()
