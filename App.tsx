
import React, { useState, useCallback, useRef } from 'react';
import { Status } from './types';
import { fileToDataUrl, segmentDentalImage } from './services/geminiService';
import { DownloadIcon, ResetIcon, UploadIcon, InfoIcon } from './components/icons';

// --- UI Components (defined outside main App component to prevent re-renders) ---

interface ImageUploaderProps {
  onImageSelect: (file: File) => void;
  isLoading: boolean;
}

const ImageUploader: React.FC<ImageUploaderProps> = ({ onImageSelect, isLoading }) => {
  const handleFileChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (file) {
      onImageSelect(file);
    }
  };

  const handleDragOver = (event: React.DragEvent<HTMLLabelElement>) => {
    event.preventDefault();
  };

  const handleDrop = (event: React.DragEvent<HTMLLabelElement>) => {
    event.preventDefault();
    const file = event.dataTransfer.files?.[0];
    if (file) {
      onImageSelect(file);
    }
  };

  return (
    <div className="w-full max-w-2xl mx-auto">
      <label
        onDragOver={handleDragOver}
        onDrop={handleDrop}
        className="flex flex-col items-center justify-center w-full h-64 border-2 border-gray-600 border-dashed rounded-lg cursor-pointer bg-gray-800 hover:bg-gray-700 transition-colors"
      >
        <div className="flex flex-col items-center justify-center pt-5 pb-6">
          <UploadIcon className="w-10 h-10 mb-4 text-gray-400" />
          <p className="mb-2 text-sm text-gray-400">
            <span className="font-semibold text-blue-400">Click to upload</span> or drag and drop
          </p>
          <p className="text-xs text-gray-500">PNG, JPG, or WEBP</p>
        </div>
        <input id="dropzone-file" type="file" className="hidden" accept="image/png, image/jpeg, image/webp" onChange={handleFileChange} disabled={isLoading} />
      </label>
    </div>
  );
};


// --- Main App Component ---

export default function App() {
  const [originalImage, setOriginalImage] = useState<string | null>(null);
  const [maskImage, setMaskImage] = useState<string | null>(null);
  const [status, setStatus] = useState<Status>(Status.IDLE);
  const [error, setError] = useState<string | null>(null);
  const [showOverlay, setShowOverlay] = useState<boolean>(false);
  const [overlayOpacity, setOverlayOpacity] = useState<number>(0.5);

  const downloadLinkRef = useRef<HTMLAnchorElement>(null);

  const handleImageSelect = useCallback(async (file: File) => {
    setStatus(Status.LOADING);
    setError(null);
    setMaskImage(null);

    try {
      const { dataUrl, mimeType } = await fileToDataUrl(file);
      setOriginalImage(dataUrl);
      const generatedMask = await segmentDentalImage(dataUrl, mimeType);
      setMaskImage(generatedMask);
      setStatus(Status.SUCCESS);
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'An unexpected error occurred.';
      setError(errorMessage);
      setStatus(Status.ERROR);
      setOriginalImage(null);
    }
  }, []);

  const handleReset = () => {
    setOriginalImage(null);
    setMaskImage(null);
    setStatus(Status.IDLE);
    setError(null);
    setShowOverlay(false);
    setOverlayOpacity(0.5);
  };

  const handleDownload = () => {
    if (maskImage && downloadLinkRef.current) {
      downloadLinkRef.current.href = maskImage;
      downloadLinkRef.current.download = 'teeth_mask.png';
      downloadLinkRef.current.click();
    }
  };

  const renderContent = () => {
    switch (status) {
      case Status.IDLE:
        return <ImageUploader onImageSelect={handleImageSelect} isLoading={false} />;
      case Status.LOADING:
        return (
          <div className="flex flex-col items-center justify-center text-center">
             <div className="w-16 h-16 border-4 border-dashed rounded-full animate-spin border-blue-500"></div>
             <p className="mt-4 text-lg text-gray-300">Analyzing X-Ray...</p>
             <p className="text-sm text-gray-500">This may take a moment.</p>
          </div>
        );
      case Status.SUCCESS:
        return (
          <div className="w-full flex flex-col gap-8">
            {/* Results Display */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              {/* Original Image */}
              <div className="bg-gray-800 p-4 rounded-lg shadow-lg">
                <h3 className="text-lg font-semibold mb-3 text-center text-gray-300">Original X-Ray</h3>
                <img src={originalImage!} alt="Original X-Ray" className="w-full h-auto object-contain rounded-md" />
              </div>

              {/* Segmented/Overlay Image */}
              <div className="bg-gray-800 p-4 rounded-lg shadow-lg">
                <h3 className="text-lg font-semibold mb-3 text-center text-gray-300">{showOverlay ? "Overlay View" : "Teeth Mask"}</h3>
                <div className="relative">
                  <img src={originalImage!} alt="X-Ray background" className={`w-full h-auto object-contain rounded-md ${showOverlay ? 'opacity-100' : 'opacity-0'}`} />
                  <img src={maskImage!} alt="Teeth Mask" className="w-full h-auto object-contain rounded-md absolute top-0 left-0" style={{ opacity: showOverlay ? overlayOpacity : 1 }} />
                </div>
              </div>
            </div>

            {/* Controls */}
            <div className="bg-gray-800 p-4 rounded-lg shadow-lg flex flex-col sm:flex-row items-center justify-between gap-4">
              <div className="flex items-center gap-4">
                 <label htmlFor="overlayToggle" className="flex items-center cursor-pointer">
                    <div className="relative">
                        <input type="checkbox" id="overlayToggle" className="sr-only" checked={showOverlay} onChange={() => setShowOverlay(s => !s)} />
                        <div className="block bg-gray-600 w-14 h-8 rounded-full"></div>
                        <div className={`dot absolute left-1 top-1 bg-white w-6 h-6 rounded-full transition-transform ${showOverlay ? 'transform translate-x-6 bg-blue-400' : ''}`}></div>
                    </div>
                    <div className="ml-3 text-gray-300 font-medium">Overlay Mask</div>
                </label>
                {showOverlay && (
                    <div className="flex items-center gap-2">
                      <input type="range" min="0" max="1" step="0.05" value={overlayOpacity} onChange={(e) => setOverlayOpacity(parseFloat(e.target.value))} className="w-32 h-2 bg-gray-600 rounded-lg appearance-none cursor-pointer" />
                      <span className="text-sm text-gray-400 w-8 text-center">{(overlayOpacity * 100).toFixed(0)}%</span>
                    </div>
                )}
              </div>
              <div className="flex items-center gap-3">
                <button onClick={handleDownload} className="flex items-center gap-2 px-4 py-2 bg-blue-600 hover:bg-blue-700 rounded-md font-semibold transition-colors disabled:opacity-50 disabled:cursor-not-allowed">
                  <DownloadIcon />
                  Download
                </button>
                 <button onClick={handleReset} className="flex items-center gap-2 px-4 py-2 bg-gray-600 hover:bg-gray-700 rounded-md font-semibold transition-colors">
                  <ResetIcon />
                  New Image
                </button>
              </div>
            </div>
          </div>
        );
      case Status.ERROR:
        return (
          <div className="text-center bg-red-900/50 border border-red-700 text-red-300 px-4 py-3 rounded-lg relative max-w-2xl mx-auto" role="alert">
            <strong className="font-bold">Error!</strong>
            <span className="block sm:inline ml-2">{error}</span>
            <button onClick={handleReset} className="mt-4 px-4 py-2 bg-red-600 hover:bg-red-700 rounded-md font-semibold transition-colors">
              Try Again
            </button>
          </div>
        );
      default:
        return null;
    }
  };

  return (
    <div className="min-h-screen bg-gray-900 text-gray-100 flex flex-col items-center p-4 sm:p-6 lg:p-8">
      <header className="w-full max-w-6xl mx-auto text-center mb-8">
        <h1 className="text-4xl sm:text-5xl font-bold text-transparent bg-clip-text bg-gradient-to-r from-blue-400 to-teal-300">
          Dental X-Ray Segmenter
        </h1>
        <p className="mt-2 text-lg text-gray-400">
          Automatically isolate teeth from panoramic dental X-rays using AI.
        </p>
      </header>

      <main className="w-full max-w-6xl flex-grow flex items-center justify-center">
        {renderContent()}
      </main>
      
      <a ref={downloadLinkRef} className="hidden"></a>

       <footer className="w-full max-w-6xl mx-auto mt-8 text-center text-gray-500 text-sm">
         <div className="flex items-center justify-center gap-2 bg-gray-800/50 p-3 rounded-lg">
            <InfoIcon className="w-5 h-5 text-blue-400 flex-shrink-0" />
            <p>This tool is for illustrative purposes only and is not intended for medical use.</p>
         </div>
      </footer>
    </div>
  );
}
