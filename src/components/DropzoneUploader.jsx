import React, { useState } from 'react';
import { useDropzone } from 'react-dropzone';
import { motion, AnimatePresence } from 'framer-motion';
import { FiUpload, FiImage, FiCheck } from 'react-icons/fi';

export default function DropzoneUploader({ onUpload, loading, image }) {
  const [isDragActive, setIsDragActive] = useState(false);

  const { getRootProps, getInputProps } = useDropzone({
    accept: { 'image/*': [] },
    multiple: false,
    onDrop: acceptedFiles => {
      if (acceptedFiles && acceptedFiles[0]) {
        onUpload(acceptedFiles[0]);
      }
    },
    onDragEnter: () => setIsDragActive(true),
    onDragLeave: () => setIsDragActive(false),
    onDropAccepted: () => setIsDragActive(false),
    onDropRejected: () => setIsDragActive(false)
  });

  return (
    <div className="space-y-4">
      {/* Upload Zone */}
      <AnimatePresence mode="wait">
        {!image ? (
          <motion.div
            key="upload-zone"
            {...getRootProps()}
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.95 }}
            whileHover={{ scale: 1.02 }}
            className={`relative border-2 border-dashed rounded-xl p-8 text-center cursor-pointer transition-all duration-300 ${
              isDragActive 
                ? 'border-gray-100 scale-105' 
                : 'border-gray-300 hover:border-gray-500'
            }`}
          >
            <input {...getInputProps()} />
            
            {/* Animated Background */}
            <div className="absolute inset-0 rounded-xl overflow-hidden">
              <motion.div
                className="absolute inset-0 bg-gray-100"
                animate={isDragActive ? { opacity: [0.1, 0.3, 0.1] } : {}}
                transition={{ duration: 2, repeat: Infinity }}
              />
            </div>

            <div className="relative z-10">
              <motion.div
                animate={isDragActive ? { scale: [1, 1.2, 1] } : {}}
                transition={{ duration: 0.5 }}
                className="mx-auto w-16 h-16 bg-[#a57b4f] rounded-full flex items-center justify-center mb-4"
              >
                <FiUpload className="w-8 h-8 text-white" />
              </motion.div>

              <h3 className="text-lg font-semibold text-black mb-2">
                {isDragActive ? 'Drop your image here!' : 'Upload Your Room Image'}
              </h3>
              
              <p className="text-slate-400 text-sm mb-4">
                Drag & drop or click to select • JPG, PNG up to 10MB
              </p>

              <motion.button
                whileHover={{ scale: 1.05 }}
                whileTap={{ scale: 0.95 }}
                className="px-6 py-2 bg-[#a57b4f] text-white rounded-lg font-medium hover:shadow-lg hover:shadow-gray-500/25 transition-all"
                type="button"
              >
                Choose File
              </motion.button>
            </div>
          </motion.div>
        ) : (
          <motion.div
            key="image-preview"
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -20 }}
            className="relative rounded-xl overflow-hidden bg-slate-800/50 border border-slate-600"
          >
            <div className="aspect-video relative">
              <img 
                src={image} 
                alt="Uploaded room" 
                className="w-full h-full object-cover"
              />
              
              {/* Overlay */}
              <div className="absolute inset-0 bg-gradient-to-t from-slate-900/80 via-transparent to-transparent" />
              
              {/* Success Badge */}
              <motion.div
                initial={{ scale: 0 }}
                animate={{ scale: 1 }}
                className="absolute top-4 right-4 w-10 h-10 bg-green-500 rounded-full flex items-center justify-center"
              >
                <FiCheck className="w-5 h-5 text-white" />
              </motion.div>

              {/* Image Info */}
              <div className="absolute bottom-0 left-0 right-0 p-4">
                <div className="flex items-center gap-2 text-white">
                  <FiImage className="w-4 h-4" />
                  <span className="text-sm font-medium">Image uploaded successfully</span>
                </div>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Loading State */}
      <AnimatePresence>
        {loading && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            className="bg-slate-800/50 border border-slate-600 rounded-lg p-4"
          >
            <div className="flex items-center gap-3">
              <motion.div
                animate={{ rotate: 360 }}
                transition={{ duration: 1, repeat: Infinity, ease: "linear" }}
                className="w-5 h-5 border-2 border-gray-400 border-t-transparent rounded-full"
              />
              <span className="text-sm text-slate-300">Processing your image...</span>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}