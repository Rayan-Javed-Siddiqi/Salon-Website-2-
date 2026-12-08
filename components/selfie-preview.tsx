"use client";

import { useEffect, useState } from "react";

// The object URL stays inside this browser tab and is revoked on removal.
export function SelfiePreview() {
  const [photo, setPhoto] = useState("");
  const [error, setError] = useState("");
  useEffect(() => () => { if (photo) URL.revokeObjectURL(photo); }, [photo]);
  return (
    <details className="selfie-preview">
      <summary>Try on yourself</summary>
      <p>Preview a selfie on this device. Personalized hairstyle generation is awaiting approval.</p>
      <label>
        Choose a selfie
        <input type="file" accept="image/jpeg,image/png,image/webp" onChange={event => {
          const file = event.currentTarget.files?.[0];
          event.currentTarget.value = "";
          if (!file) return;
          if (!["image/jpeg", "image/png", "image/webp"].includes(file.type) || file.size > 8 * 1024 * 1024) {
            setError("Choose a JPEG, PNG or WebP image under 8 MB.");
            return;
          }
          setError("");
          setPhoto(URL.createObjectURL(file));
        }} />
      </label>
      {error && <p role="alert">{error}</p>}
      {photo && <figure>
        {/* Blob URLs are local to the browser and cannot use server image optimization. */}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={photo} alt="Your original selfie" onError={() => { setPhoto(""); setError("This image could not be opened."); }} />
        <button type="button" onClick={() => setPhoto("")}>Remove selfie</button>
      </figure>}
    </details>
  );
}
