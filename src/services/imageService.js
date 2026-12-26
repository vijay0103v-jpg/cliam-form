/**
 * Client-Side Image Compression & Fallback Service
 * Resizes and compresses image files (JPEG, PNG, WebP) to dramatically reduce
 * Firebase Storage footprint (typically 90-95% reduction from 5MB+ down to ~150KB)
 * and provides base64 embedded fallback when Firebase Cloud Storage quota is reached.
 */

/**
 * Compresses an image file before upload.
 * If file is not an image (e.g. PDF) or is already small, returns original file.
 * 
 * @param {File|Blob} file - The file to compress
 * @param {Object} [options] - Compression options
 * @param {number} [options.maxWidth=1600] - Max width in pixels
 * @param {number} [options.maxHeight=1600] - Max height in pixels
 * @param {number} [options.quality=0.8] - JPEG quality (0.0 to 1.0)
 * @param {string} [options.mimeType='image/jpeg'] - Output MIME type
 * @returns {Promise<File|Blob>} Compressed File or original file on failure/skip
 */
export async function compressImage(file, options = {}) {
  const {
    maxWidth = 1600,
    maxHeight = 1600,
    quality = 0.8,
    mimeType = 'image/jpeg',
  } = options;

  if (!file || !file.type || !file.type.startsWith('image/')) {
    return file; // If not an image (e.g., PDF), return untouched
  }

  // If image is already smaller than 120KB, no need to compress further
  if (file.size && file.size < 120 * 1024) {
    return file;
  }

  return new Promise((resolve) => {
    try {
      const reader = new FileReader();
      reader.onload = (e) => {
        const img = new Image();
        img.onload = () => {
          try {
            let { width, height } = img;

            // Calculate proportional dimensions
            if (width > maxWidth || height > maxHeight) {
              if (width / height > maxWidth / maxHeight) {
                height = Math.round((height * maxWidth) / width);
                width = maxWidth;
              } else {
                width = Math.round((width * maxHeight) / height);
                height = maxHeight;
              }
            }

            const canvas = document.createElement('canvas');
            canvas.width = width;
            canvas.height = height;

            const ctx = canvas.getContext('2d');
            if (!ctx) {
              resolve(file);
              return;
            }

            // Fill white background for transparent PNGs converted to JPEG
            if (mimeType === 'image/jpeg') {
              ctx.fillStyle = '#FFFFFF';
              ctx.fillRect(0, 0, width, height);
            }

            ctx.drawImage(img, 0, 0, width, height);

            canvas.toBlob(
              (blob) => {
                if (!blob) {
                  resolve(file);
                  return;
                }

                // Construct clean filename
                const originalName = file.name || 'receipt.jpg';
                const extension = mimeType === 'image/jpeg' ? '.jpg' : '.webp';
                const newName = originalName.replace(/\.[^/.]+$/, '') + extension;

                const compressedFile = new File([blob], newName, {
                  type: mimeType,
                  lastModified: Date.now(),
                });

                console.info(
                  `[ImageCompressor] Compressed "${originalName}" from ${(file.size / 1024).toFixed(1)}KB to ${(compressedFile.size / 1024).toFixed(1)}KB (${Math.round((1 - compressedFile.size / file.size) * 100)}% reduction)`
                );

                resolve(compressedFile);
              },
              mimeType,
              quality
            );
          } catch (err) {
            console.warn('[ImageCompressor] Processing error, falling back to original file:', err);
            resolve(file);
          }
        };

        img.onerror = () => resolve(file);
        img.src = e.target.result;
      };

      reader.onerror = () => resolve(file);
      reader.readAsDataURL(file);
    } catch (err) {
      console.warn('[ImageCompressor] Reader error, falling back to original file:', err);
      resolve(file);
    }
  });
}

/**
 * Compresses an image to a lightweight Base64 Data URL (e.g. ~30KB - 60KB).
 * Used as a zero-failure fallback directly in Firestore database records
 * when Firebase Cloud Storage quota is full or unavailable.
 *
 * @param {File|Blob} file - The image file to compress
 * @param {Object} [options] - Compression options
 * @param {number} [options.maxWidth=900] - Max dimension in pixels
 * @param {number} [options.maxHeight=900] - Max dimension in pixels
 * @param {number} [options.quality=0.62] - JPEG quality
 * @returns {Promise<string>} Base64 data URL
 */
export async function compressImageToBase64(file, options = {}) {
  const {
    maxWidth = 900,
    maxHeight = 900,
    quality = 0.62,
  } = options;

  if (!file) return null;

  return new Promise((resolve) => {
    try {
      const reader = new FileReader();
      reader.onload = (e) => {
        const img = new Image();
        img.onload = () => {
          try {
            let { width, height } = img;
            if (width > maxWidth || height > maxHeight) {
              if (width / height > maxWidth / maxHeight) {
                height = Math.round((height * maxWidth) / width);
                width = maxWidth;
              } else {
                width = Math.round((width * maxHeight) / height);
                height = maxHeight;
              }
            }

            const canvas = document.createElement('canvas');
            canvas.width = width;
            canvas.height = height;
            const ctx = canvas.getContext('2d');
            if (!ctx) {
              resolve(e.target.result);
              return;
            }

            ctx.fillStyle = '#FFFFFF';
            ctx.fillRect(0, 0, width, height);
            ctx.drawImage(img, 0, 0, width, height);

            const dataUrl = canvas.toDataURL('image/jpeg', quality);
            console.info(`[ImageCompressor] Generated database fallback Data URL (~${Math.round(dataUrl.length / 1024)} KB)`);
            resolve(dataUrl);
          } catch {
            resolve(e.target.result);
          }
        };
        img.onerror = () => resolve(e.target.result);
        img.src = e.target.result;
      };
      reader.onerror = () => resolve(null);
      reader.readAsDataURL(file);
    } catch {
      resolve(null);
    }
  });
}

/**
 * Safely opens a receipt URL in a new tab/window.
 * Handles both remote URLs (Firebase Storage) and Data URLs (Chrome blocks direct navigation to data URLs).
 * 
 * @param {string} url - Image URL or Data URL
 */
export function openReceipt(url) {
  if (!url) return;
  if (url.startsWith('data:')) {
    const win = window.open('');
    if (win) {
      win.document.write(`
        <!DOCTYPE html>
        <html>
          <head>
            <meta charset="utf-8" />
            <meta name="viewport" content="width=device-width, initial-scale=1.0" />
            <title>Claimora — Receipt View</title>
            <style>
              body {
                margin: 0;
                background: #0b0f19;
                color: #e2e8f0;
                font-family: system-ui, -apple-system, sans-serif;
                display: flex;
                flex-direction: column;
                align-items: center;
                justify-content: center;
                min-height: 100vh;
                padding: 1.5rem;
                box-sizing: border-box;
              }
              img {
                max-width: 100%;
                max-height: 85vh;
                border-radius: 12px;
                box-shadow: 0 20px 40px rgba(0,0,0,0.6);
                object-fit: contain;
                border: 1px solid rgba(255,255,255,0.1);
              }
              .toolbar {
                margin-top: 1rem;
                display: flex;
                gap: 1rem;
              }
              .btn {
                background: #4f46e5;
                color: white;
                padding: 0.5rem 1.25rem;
                border-radius: 8px;
                text-decoration: none;
                font-size: 0.85rem;
                font-weight: 600;
              }
            </style>
          </head>
          <body>
            <img src="${url}" alt="Receipt Voucher" />
            <div class="toolbar">
              <a href="${url}" download="receipt.jpg" class="btn">⬇ Download Receipt</a>
            </div>
          </body>
        </html>
      `);
      win.document.close();
    }
  } else {
    window.open(url, '_blank', 'noopener,noreferrer');
  }
}
