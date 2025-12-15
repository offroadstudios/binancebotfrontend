/**
 * URL utility functions with validation to prevent URI malformed errors
 */

/**
 * Safely encode a value for use in a URL path segment
 * Handles edge cases that could cause "URI malformed" errors
 */
export function safeEncodePathSegment(value) {
  if (!value || typeof value !== 'string') {
    return '';
  }
  
  try {
    // First, ensure we're not double-encoding
    // If it looks already encoded, decode first
    if (value.includes('%') && /%[0-9A-Fa-f]{2}/.test(value)) {
      try {
        value = decodeURIComponent(value);
      } catch (e) {
        // If decoding fails, continue with original value
      }
    }
    
    // Encode the value
    const encoded = encodeURIComponent(value);
    
    // Validate the encoded value can be decoded (catches malformed URIs)
    try {
      decodeURIComponent(encoded);
      return encoded;
    } catch (e) {
      console.error('[urlUtils] Encoded value cannot be decoded:', value, e);
      // Fallback: remove invalid characters and encode again
      const cleaned = value.replace(/[^\w\s-]/g, '').trim();
      return encodeURIComponent(cleaned || 'invalid');
    }
  } catch (e) {
    console.error('[urlUtils] Error encoding path segment:', value, e);
    // Ultimate fallback: use a safe placeholder
    return 'invalid';
  }
}

/**
 * Safely encode a value for use in a URL query parameter
 */
export function safeEncodeQueryParam(value) {
  return safeEncodePathSegment(value);
}

/**
 * Safely construct a URL path with encoded segments
 */
export function safeUrlPath(...segments) {
  return segments
    .filter(s => s != null && s !== '')
    .map(s => safeEncodePathSegment(String(s)))
    .join('/');
}

/**
 * Validate and sanitize a URL to prevent malformed URI errors
 */
export function sanitizeUrl(url) {
  if (!url || typeof url !== 'string') {
    return '';
  }
  
  try {
    // Try to parse the URL - this will throw if malformed
    new URL(url, window.location.origin);
    return url;
  } catch (e) {
    console.error('[urlUtils] Malformed URL detected:', url, e);
    // Return empty string or a safe fallback
    return '';
  }
}

