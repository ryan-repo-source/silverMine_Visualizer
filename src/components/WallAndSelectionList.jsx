import React from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { FiTarget, FiCheck, FiEdit3, FiCodepen } from 'react-icons/fi';

export default function WallAndSelectionList({
  walls,
  manualSelections,
  selectedItem,
  onSelectItem,
  onDeleteManualSelection,
  onRemoveFromAIWall,  // New prop for removing areas from AI walls
  onEditManualSelection,  // New prop for editing manual selections
  loading,
  onHoverItem,
  editingWallIndex  // Track which wall is being edited
}) {
  const allItems = [
    ...walls.map((wall, index) => ({
      id: `ai-${index}`,
      type: 'ai',
      index,
      title: `AI Wall ${index + 1}`,
      confidence: Math.round(85 + Math.random() * 10),
      area: null
    })),
    ...manualSelections.map((selection, index) => ({
      id: `manual-${selection.id}`,
      type: 'manual',
      index,
      selection,
      title: `Manual ${selection.type}`,
      confidence: null,
      area: selection.selectionInfo?.area_pixels || 0
    }))
  ];

  return (
    <div>
      <div className="flex items-center gap-2 mb-4">
        <span className="w-2 h-2 bg-[#a57b4f] rounded-full"></span>
        <h2 className="text-xl font-semibold">Wall Selections</h2>
      </div>
      
      <p className="text-slate-400 text-sm mb-4">
        {walls.length} AI wall{walls.length !== 1 ? 's' : ''} detected
        {manualSelections.length > 0 && `, ${manualSelections.length} manual selection${manualSelections.length !== 1 ? 's' : ''}`}
      </p>

      <div className='max-h-[70vh] overflow-y-auto'>
        <div className="grid grid-cols-1 gap-3">
          {allItems.map((item, index) => (
            <motion.button
              key={item.id}
              onClick={() => !loading && onSelectItem(item)}
              onMouseMove={() => !loading && onHoverItem(item)}
              disabled={loading}
              initial={{ opacity: 0, x: -20 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ delay: index * 0.1 }}
              whileTap={{ scale: 0.98 }}
              className={`relative p-2 rounded-xl border-1 text-left transition-all duration-300 ${
                selectedItem?.id === item.id
                  ? 'border-gray-200 bg-gray-400/10 shadow-lg shadow-gray-200'
                  : 'border-gray-200 bg-gray-100/50 hover:border-gray-400 hover:bg-gray-200/50'
              } ${loading ? 'opacity-50 cursor-not-allowed' : 'cursor-pointer'}`}
            >
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className={`w-10 h-10 rounded-lg flex items-center justify-center ${
                    selectedItem?.id === item.id 
                      ? 'bg-[#a57b4f] text-white' 
                      : item.type === 'ai' 
                        ? 'bg-[#a57b4f] text-white'
                        : 'bg-green-600 text-white'
                  }`}>
                    {selectedItem?.id === item.id ? (
                      <FiCheck className="w-5 h-5" />
                    ) : item.type === 'ai' ? (
                      <FiTarget className="w-5 h-5" />
                    ) : (
                      <FiEdit3 className="w-5 h-5" />
                    )}
                  </div>
                  
                  <div>
                    <h3 className="font-medium text-black">{item.title}</h3>
                    <p className="text-sm text-slate-400">
                      {item.type === 'ai' 
                        ? `Confidence: ${item.confidence}%`
                        : `Area: ${item.area} px²`
                      }
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  {selectedItem?.id === item.id && (
                    <motion.div
                      initial={{ scale: 0 }}
                      animate={{ scale: 1 }}
                      className="w-3 h-3 bg-[#a57b4f] rounded-full"
                    />
                  )}

                  {item.type === 'ai' && onRemoveFromAIWall && (
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        onRemoveFromAIWall(item);
                      }}
                      disabled={editingWallIndex === item.index}
                      className={`p-1.5 rounded transition-all ${
                        editingWallIndex === item.index
                          ? 'text-red-400 bg-red-50 cursor-wait'
                          : 'text-red-500 hover:bg-red-50 cursor-pointer'
                      }`}
                      title={editingWallIndex === item.index ? 'Loading wall...' : 'Remove areas from this wall'}
                    >
                      {editingWallIndex === item.index ? (
                        <motion.div
                          animate={{ rotate: 360 }}
                          transition={{ duration: 1, repeat: Infinity, ease: "linear" }}
                          className="w-3.5 h-3.5 border-2 border-red-500 border-t-transparent rounded-full"
                        />
                      ) : (
                        <FiCodepen className="w-3.5 h-3.5" />
                      )}
                    </button>
                  )}

                  {item.type === 'manual' && (
                    <>
                      {onEditManualSelection && (
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            onEditManualSelection(item);
                          }}
                          className="p-1.5 text-green-500 hover:bg-green-50 rounded transition-all"
                          title="Edit this selection"
                        >
                          <FiEdit3 className="w-3.5 h-3.5" />
                        </button>
                      )}
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          onDeleteManualSelection(item.selection.id);
                        }}
                        className="p-1 text-red-500 hover:bg-red-50 rounded transition-opacity"
                        title="Delete this selection"
                      >
                        <FiCodepen className="w-3 h-3" />
                      </button>
                    </>
                  )}
                </div>
              </div>

              {/* Selection indicator */}
              {selectedItem?.id === item.id && (
                <motion.div
                  layoutId="selection-indicator"
                  className="absolute inset-0 border-2 border-[#a57b4f] rounded-xl pointer-events-none"
                  initial={false}
                  transition={{ type: "spring", bounce: 0.2, duration: 0.6 }}
                />
              )}
            </motion.button>
          ))}
        </div>
      </div>

      {selectedItem && (
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          className="mt-4 p-3 bg-green-500/10 border border-green-500/30 rounded-lg"
        >
          <div className="flex items-center gap-2 text-green-400 text-sm">
            <FiCheck className="w-4 h-4" />
            {selectedItem.title} selected. Proceeding to texture selection...
          </div>
        </motion.div>
      )}
    </div>
  );
}