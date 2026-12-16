// Per-user wallpapers stored as base64 data URLs in the dashboard's Firestore.
//
//   users/{uid}                    { wallpaper: WallpaperKey }   (selection)
//   users/{uid}/wallpapers/{id}    { name, data, createdAt }     (uploads)
//
// A Firestore document is capped at 1 MiB, so uploads are resized and
// re-encoded as JPEG in the browser until the base64 string fits.
import { useEffect, useState } from "react";
import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
} from "firebase/firestore";
import type { User } from "firebase/auth";
import { db } from "../firebase";

// "builtin:<file name>" for bundled images (file names survive rebuilds,
// hashed asset URLs do not) or "custom:<doc id>" for uploads.
export type WallpaperKey = `builtin:${string}` | `custom:${string}`;

export type CustomWallpaper = { id: string; name: string; data: string };

const MAX_DATA_URL_CHARS = 900_000; // leaves headroom under the 1 MiB doc cap
const MAX_EDGE_PX = 2560;
export const MAX_CUSTOM_WALLPAPERS = 12;

const loadImage = (file: File) =>
  new Promise<HTMLImageElement>((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(url);
      resolve(img);
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error("That file isn't an image the browser can read."));
    };
    img.src = url;
  });

// Resize and JPEG-encode, lowering quality then size until it fits.
export const imageFileToBase64 = async (file: File) => {
  const img = await loadImage(file);
  let scale = Math.min(1, MAX_EDGE_PX / Math.max(img.width, img.height));
  const canvas = document.createElement("canvas");
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas isn't available in this browser.");

  for (let attempt = 0; attempt < 8; attempt++) {
    canvas.width = Math.round(img.width * scale);
    canvas.height = Math.round(img.height * scale);
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
    for (const quality of [0.85, 0.75, 0.65, 0.55]) {
      const data = canvas.toDataURL("image/jpeg", quality);
      if (data.length <= MAX_DATA_URL_CHARS) return data;
    }
    scale *= 0.8;
  }
  throw new Error("Couldn't shrink that image enough to save it.");
};

export const useWallpapers = (user: User | null) => {
  const uid = user?.uid;
  const [custom, setCustom] = useState<CustomWallpaper[]>([]);
  const [selected, setSelected] = useState<WallpaperKey | null>(null);

  useEffect(() => {
    if (!uid) return;
    const unsubList = onSnapshot(
      query(
        collection(db, "users", uid, "wallpapers"),
        orderBy("createdAt", "asc"),
      ),
      (snap) =>
        setCustom(
          snap.docs.map((d) => ({
            id: d.id,
            name: String(d.data().name ?? "Wallpaper"),
            data: String(d.data().data ?? ""),
          })),
        ),
      (err) => console.warn("Wallpaper list failed", err),
    );
    const unsubPrefs = onSnapshot(
      doc(db, "users", uid),
      (snap) => setSelected((snap.data()?.wallpaper as WallpaperKey) ?? null),
      (err) => console.warn("Wallpaper preference failed", err),
    );
    return () => {
      unsubList();
      unsubPrefs();
      setCustom([]);
      setSelected(null);
    };
  }, [uid]);

  const select = async (key: WallpaperKey) => {
    if (!uid) return;
    setSelected(key); // optimistic; the snapshot confirms it
    await setDoc(doc(db, "users", uid), { wallpaper: key }, { merge: true });
  };

  const upload = async (file: File) => {
    if (!uid) throw new Error("Sign in to upload wallpapers.");
    if (custom.length >= MAX_CUSTOM_WALLPAPERS)
      throw new Error(
        `You can keep up to ${MAX_CUSTOM_WALLPAPERS} wallpapers.`,
      );
    const data = await imageFileToBase64(file);
    const ref = await addDoc(collection(db, "users", uid, "wallpapers"), {
      name: file.name.replace(/\.[^.]+$/, "").slice(0, 80),
      data,
      createdAt: serverTimestamp(),
    });
    await select(`custom:${ref.id}`);
  };

  const remove = async (id: string) => {
    if (!uid) return;
    await deleteDoc(doc(db, "users", uid, "wallpapers", id));
  };

  return { custom, selected, select, upload, remove };
};
