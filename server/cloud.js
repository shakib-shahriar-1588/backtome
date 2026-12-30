import { v2 as cloudinary } from "cloudinary";

cloudinary.config({
  cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
  api_key: process.env.CLOUDINARY_API_KEY,
  api_secret: process.env.CLOUDINARY_API_SECRET,
});

export const uploadImage = (buffer, folder = "backtome") =>
  new Promise((resolve, reject) => {
    cloudinary.uploader
      .upload_stream(
        {
          folder,
          resource_type: "image",
          transformation: [
            {
              width: 1200,
              height: 1200,
              crop: "limit",
              quality: "auto:eco",
              fetch_format: "auto",
            },
          ],
        },
        (err, result) =>
          err ? reject(err) : resolve({ url: result.secure_url, publicId: result.public_id })
      )
      .end(buffer);
  });

export const deleteImage = (publicId) =>
  publicId ? cloudinary.uploader.destroy(publicId).catch(console.error) : Promise.resolve();

export async function removeImages(doc) {
  const ids = [
    ...(doc?.images?.map((i) => i.publicId) || []),
    ...(doc?.proofImages?.map((i) => i.publicId) || []),
    doc?.imageId,
  ].filter(Boolean);
  for (const id of ids) {
    await cloudinary.uploader.destroy(id).catch(console.error);
  }
}