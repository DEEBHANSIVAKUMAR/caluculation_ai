import { useState, useCallback, useRef } from 'react';
import { useDropzone } from 'react-dropzone';
import { Upload, X, Image, CheckCircle, AlertCircle } from 'lucide-react';
import clsx from 'clsx';
import Button from './Button';
import Badge from './Badge';

const ACCEPTED_TYPES = {
  'image/jpeg': ['.jpg', '.jpeg'],
  'image/png': ['.png'],
  'image/webp': ['.webp'],
};

const MAX_FILE_SIZE = 10 * 1024 * 1024; // 10MB

export default function Dropzone({
  onFilesChange,
  accept = ACCEPTED_TYPES,
  maxSize = MAX_FILE_SIZE,
  multiple = true,
  maxFiles = 10,
  disabled = false,
  className,
  showPreviews = true,
}) {
  const [files, setFiles] = useState([]);
  const [errors, setErrors] = useState({});
  const fileInputRef = useRef(null);

  const validateFile = (file) => {
    const validTypes = Object.keys(accept);
    if (!validTypes.includes(file.type)) {
      return 'Invalid file type. Please upload JPEG, PNG, or WebP images.';
    }
    if (file.size > maxSize) {
      return `File size exceeds ${maxSize / (1024 * 1024)}MB limit.`;
    }
    return null;
  };

  const onDrop = useCallback((acceptedFiles, rejectedFiles) => {
    const newFiles = [];
    const newErrors = { ...errors };

    acceptedFiles.forEach((file) => {
      const error = validateFile(file);
      if (error) {
        newErrors[file.name] = error;
      } else {
        newFiles.push(file);
      }
    });

    rejectedFiles.forEach(({ file, errors: fileErrors }) => {
      newErrors[file.name] = fileErrors[0]?.message || 'Invalid file';
    });

    setFiles((prev) => {
      const combined = [...prev, ...newFiles];
      return multiple ? combined.slice(0, maxFiles) : combined.slice(0, 1);
    });
    setErrors(newErrors);

    if (newFiles.length > 0 && onFilesChange) {
      onFilesChange(multiple ? newFiles.slice(0, maxFiles) : newFiles.slice(0, 1));
    }
  }, [errors, multiple, maxFiles, maxSize, accept, onFilesChange]);

  const { getRootProps, getInputProps, isDragActive, isDragReject } = useDropzone({
    onDrop,
    accept,
    maxSize,
    multiple,
    disabled,
    noClick: false,
    noKeyboard: false,
  });

  const removeFile = (index) => {
    setFiles((prev) => prev.filter((_, i) => i !== index));
    setErrors((prev) => {
      const newErrors = { ...prev };
      delete newErrors[files[index]?.name];
      return newErrors;
    });
  };

  const clearFiles = () => {
    setFiles([]);
    setErrors({});
  };

  const handleFileSelect = (e) => {
    const newFiles = Array.from(e.target.files);
    onDrop(newFiles, []);
  };

  if (!showPreviews) {
    return (
      <div {...getRootProps()} className={clsx('dropzone', isDragActive && 'dropzone-active', isDragReject && 'border-danger-500 bg-danger-50', disabled && 'opacity-50 cursor-not-allowed', className)}>
        <input {...getInputProps()} ref={fileInputRef} />
        <div className="flex flex-col items-center gap-4">
          <div className="w-12 h-12 rounded-full bg-primary-100 flex items-center justify-center">
            <Upload className="w-6 h-6 text-primary-600" aria-hidden="true" />
          </div>
          <div className="text-center">
            <p className="text-lg font-medium text-secondary-900">Drop images here or click to browse</p>
            <p className="text-sm text-secondary-500 mt-1">JPEG, PNG, WebP up to 10MB each</p>
          </div>
          {!disabled && (
            <Button variant="outline" onClick={() => fileInputRef.current?.click()}>
              <span>Choose Files</span>
              <input {...getInputProps()} type="file" className="sr-only" multiple={multiple} accept={Object.keys(accept).join(',')} onChange={handleFileSelect} />
            </Button>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className={clsx('w-full', className)}>
      <div
        {...getRootProps()}
        className={clsx('dropzone', isDragActive && 'dropzone-active', isDragReject && 'border-danger-500 bg-danger-50', disabled && 'opacity-50 cursor-not-allowed')}
        role="button"
        tabIndex={disabled ? -1 : 0}
        aria-label="File upload dropzone"
      >
        <input {...getInputProps()} />
        <div className="flex flex-col items-center gap-4">
          <div className="w-12 h-12 rounded-full bg-primary-100 flex items-center justify-center">
            <Upload className="w-6 h-6 text-primary-600" aria-hidden="true" />
          </div>
          <div className="text-center">
            <p className="text-lg font-medium text-secondary-900">{isDragActive ? 'Drop files here...' : 'Drag & drop images here, or click to browse'}</p>
            <p className="text-sm text-secondary-500 mt-1">JPEG, PNG, WebP up to 10MB each {multiple ? `• Max ${maxFiles} files` : ''}</p>
          </div>
        </div>
      </div>

      {files.length > 0 && (
        <div className="mt-4 space-y-2" role="list" aria-label="Uploaded files">
          {files.map((file, index) => {
            const error = errors[file.name];
            const objectUrl = URL.createObjectURL(file);

            return (
              <div key={`${file.name}-${index}`} className="flex items-center gap-3 p-3 bg-white border border-secondary-200 rounded-lg animate-in" role="listitem">
                <div className="relative w-16 h-16 rounded-lg overflow-hidden bg-secondary-100 flex-shrink-0">
                  {file.type.startsWith('image/') ? (
                    <img src={objectUrl} alt="" className="w-full h-full object-cover" loading="lazy" />
                  ) : (
                    <Image className="w-8 h-8 text-secondary-400 mx-auto my-auto" aria-hidden="true" />
                  )}
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium text-secondary-900 truncate">{file.name}</p>
                  <p className="text-xs text-secondary-500">{(file.size / 1024).toFixed(1)} KB</p>
                  {error && (
                    <p className="text-xs text-danger-600 mt-1 flex items-center gap-1">
                      <AlertCircle className="w-3 h-3" aria-hidden="true" />
                      {error}
                    </p>
                  )}
                </div>
                <div className="flex items-center gap-2">
                  {!error && (
                    <Badge variant="success" className="flex items-center gap-1">
                      <CheckCircle className="w-3 h-3" aria-hidden="true" />
                      Ready
                    </Badge>
                  )}
                  <button
                    type="button"
                    onClick={() => removeFile(index)}
                    className="p-1.5 rounded-lg text-secondary-400 hover:text-danger-600 hover:bg-danger-50 transition-colors"
                    aria-label={`Remove ${file.name}`}
                    disabled={disabled}
                  >
                    <X className="w-4 h-4" aria-hidden="true" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {files.length > 0 && !disabled && (
        <div className="mt-4 flex justify-end">
          <Button variant="ghost" onClick={clearFiles} size="sm">
            Clear all
          </Button>
        </div>
      )}
    </div>
  );
}