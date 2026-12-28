let photos = new Set<string>();

export function photoLifetime() {
  const owner = photos;
  return (uri: string): string => {
    if (uri.startsWith('blob:')) {
      if (owner === photos) photos.add(uri);
      else URL.revokeObjectURL(uri);
    }
    return uri;
  };
}

export function releasePhoto(uri: string): void {
  if (photos.delete(uri)) URL.revokeObjectURL(uri);
}

export function endPhotoSession(): void {
  for (const uri of photos) URL.revokeObjectURL(uri);
  photos = new Set();
}
