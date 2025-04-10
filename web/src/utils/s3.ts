import { S3Client } from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import { GetObjectCommand, PutObjectCommand } from '@aws-sdk/client-s3';

// Initialize S3 client
const s3Client = new S3Client({
  region: process.env.AWS_REGION || 'us-east-1',
  credentials: {
    accessKeyId: process.env.AWS_ACCESS_KEY_ID || '',
    secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY || '',
  },
});

// Define bucket name from environment
const bucketName = process.env.S3_BUCKET_NAME || '';

/**
 * Supported file types and their maximum sizes in bytes
 */
const SUPPORTED_FILE_TYPES: Record<string, number> = {
  // Documents
  'application/pdf': 10 * 1024 * 1024, // 10MB
  'application/msword': 5 * 1024 * 1024, // 5MB
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document': 5 * 1024 * 1024, // 5MB for .docx
  'text/plain': 2 * 1024 * 1024, // 2MB

  // Images
  'image/jpeg': 5 * 1024 * 1024, // 5MB
  'image/png': 5 * 1024 * 1024, // 5MB
  'image/gif': 5 * 1024 * 1024, // 5MB

  // Audio
  'audio/mpeg': 50 * 1024 * 1024, // 50MB
  'audio/wav': 50 * 1024 * 1024, // 50MB
  'audio/ogg': 50 * 1024 * 1024, // 50MB

  // Video
  'video/mp4': 100 * 1024 * 1024, // 100MB
  'video/quicktime': 100 * 1024 * 1024, // 100MB
  'video/webm': 100 * 1024 * 1024, // 100MB
};

/**
 * Validates file type and size
 * @param fileType MIME type of the file
 * @param fileSize Size of the file in bytes
 * @returns Object containing validation result and error message if any
 */
export function validateFile(fileType: string, fileSize: number): { valid: boolean; message?: string } {
  // Check if file type is supported
  if (!Object.keys(SUPPORTED_FILE_TYPES).includes(fileType)) {
    return { valid: false, message: 'Unsupported file type' };
  }

  // Check if file size is within limits
  const maxSize = SUPPORTED_FILE_TYPES[fileType];
  if (fileSize > maxSize) {
    return { 
      valid: false, 
      message: `File too large. Maximum size for ${fileType} is ${maxSize / (1024 * 1024)}MB`
    };
  }

  return { valid: true };
}

/**
 * Generates a unique file key for S3
 * @param userId User ID
 * @param originalFilename Original filename
 * @returns Unique file key
 */
export function generateFileKey(userId: string, originalFilename: string): string {
  const timestamp = Date.now();
  const randomString = Math.random().toString(36).substring(2, 10);
  const fileExtension = originalFilename.split('.').pop() || '';
  
  return `uploads/${userId}/${timestamp}-${randomString}.${fileExtension}`;
}

/**
 * Generates a pre-signed URL for file upload
 * @param userId User ID
 * @param fileType MIME type of the file
 * @param fileSize Size of the file in bytes
 * @param originalFilename Original filename
 * @returns Pre-signed URL and file metadata
 */
export async function generateUploadUrl(
  userId: string,
  fileType: string,
  fileSize: number,
  originalFilename: string
): Promise<{
  uploadUrl: string;
  fileKey: string;
  expires: number;
}> {
  // Validate S3 bucket configuration
  if (!bucketName) {
    throw new Error('S3 bucket not configured');
  }

  // Generate a unique file key
  const fileKey = generateFileKey(userId, originalFilename);
  
  // Set expiration time (15 minutes)
  const expiresIn = 60 * 15;

  // Create pre-signed URL for PUT operation
  const command = new PutObjectCommand({
    Bucket: bucketName,
    Key: fileKey,
    ContentType: fileType,
  });

  const uploadUrl = await getSignedUrl(s3Client, command, { expiresIn });

  return {
    uploadUrl,
    fileKey,
    expires: expiresIn,
  };
}

/**
 * Generates a pre-signed URL for file download
 * @param fileKey S3 file key
 * @param originalFilename Original filename to use in Content-Disposition
 * @returns Pre-signed download URL
 */
export async function generateDownloadUrl(
  fileKey: string,
  originalFilename: string
): Promise<{
  downloadUrl: string;
  expires: number;
}> {
  // Validate S3 bucket configuration
  if (!bucketName) {
    throw new Error('S3 bucket not configured');
  }
  
  // Set expiration time (15 minutes)
  const expiresIn = 60 * 15;

  // Create pre-signed URL for GET operation
  const command = new GetObjectCommand({
    Bucket: bucketName,
    Key: fileKey,
    ResponseContentDisposition: `attachment; filename="${encodeURIComponent(originalFilename)}"`,
  });

  const downloadUrl = await getSignedUrl(s3Client, command, { expiresIn });

  return {
    downloadUrl,
    expires: expiresIn,
  };
}