/**
 * Application entry point
 * 3D Gaussian Splatting WebGPU Viewer
 */

import { App } from './app/app';
import { setHidden } from './app/dom-elements';
import type { CameraJsonPreset } from './app/managers';
import { testONNXModel, runONNXIntegrationTest, runONNXPerformanceTest } from './ONNX';
import { initOrtEnvironment, getDefaultOrtWasmPaths } from './config/ort-config';

async function loadFirstCamera(url: string): Promise<CameraJsonPreset> {
  const response = await fetch(url);
  if (!response.ok) {
    throw new Error(`Failed to load camera file: ${response.status} ${response.statusText}`);
  }

  const cameras = await response.json();
  if (!Array.isArray(cameras) || cameras.length === 0) {
    throw new Error('Camera file does not contain any camera entries');
  }

  return cameras[0] as CameraJsonPreset;
}

async function applyQueryParameters(app: App): Promise<void> {
  const params = new URLSearchParams(window.location.search);
  const modelUrl = params.get('model_url') ?? params.get('load');
  const cameraUrl = params.get('camera_url');
  const lockCamera = params.get('lock_camera') === '1';

  if (modelUrl || cameraUrl) {
    document.querySelector('.ui-container')?.classList.add('hidden');
  }

  const camera = cameraUrl ? await loadFirstCamera(cameraUrl) : null;
  if (camera) {
    app.setCameraFromCameraJson(camera, { lock: lockCamera });
  }

  if (modelUrl) {
    await app.loadGaussian(modelUrl);
  }

  if (camera) {
    app.setCameraFromCameraJson(camera, { lock: lockCamera });
  }
}

// Bootstrap the application when DOM is ready
window.addEventListener("DOMContentLoaded", () => {
  // 在应用启动前配置ORT环境
  const wasmPaths = getDefaultOrtWasmPaths();
  initOrtEnvironment(wasmPaths);
  console.log(`[Main] Pre-configured ORT environment with paths: ${wasmPaths}`);
  
  const app = new App();
  
  app.init()
    .then(() => {
      // Set global app instance
      appInstance = app;
      window.gaussianApp = app;
      
      // Setup global ONNX functions
      window.loadONNXModel = async (modelPath?: string, name?: string) => {
        if (appInstance) {
          return appInstance.loadONNXModelPublic(modelPath, name);
        }
        throw new Error('App not initialized');
      };
      
      window.controlAnimation = (action: 'start' | 'pause' | 'resume' | 'stop', speed?: number) => {
        if (appInstance) {
          appInstance.controlDynamicAnimation(action, speed);
        }
      };
      
      window.setAnimationTime = (time: number) => {
        if (appInstance) {
          appInstance.setDynamicAnimationTime(time);
        }
      };
      
      window.getAppStats = () => {
        if (appInstance) {
          return {
            models: appInstance.getModels(),
            performance: appInstance.getDynamicPerformanceStats()
          };
        }
        return null;
      };
      
      console.log('🌟 WebGaussianJS initialized with ONNX support');
      console.log('💡 Try: loadONNXModel(), controlAnimation("start"), setAnimationTime(0.5)');

      return applyQueryParameters(app);
    })
    .catch((err: Error) => {
      // Show error to user
      console.error("Failed to initialize application:", err);
      alert(`Initialization error: ${err.message}`);
      
      // Show WebGPU fallback message if present
      const noWebGPU = document.getElementById("noWebGPU");
      if (noWebGPU) {
        setHidden(noWebGPU, false);
      }
    });
});

// Make ONNX testing and app functionality available globally for development
declare global {
  interface Window {
    testONNXModel: () => Promise<void>;
    runONNXIntegrationTest: () => Promise<boolean>;
    runONNXPerformanceTest: () => Promise<void>;
    gaussianApp?: App;
    loadONNXModel: (modelPath?: string, name?: string) => Promise<void>;
    controlAnimation: (action: 'start' | 'pause' | 'resume' | 'stop', speed?: number) => void;
    setAnimationTime: (time: number) => void;
    getAppStats: () => any;
  }
}

let appInstance: App | null = null;

window.testONNXModel = testONNXModel;
window.runONNXIntegrationTest = runONNXIntegrationTest;
window.runONNXPerformanceTest = runONNXPerformanceTest;
