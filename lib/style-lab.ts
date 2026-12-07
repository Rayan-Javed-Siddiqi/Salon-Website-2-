export const faceModels = [
  { id: "oval", label: "Oval", tone: "Light warm skin" },
  { id: "square", label: "Square", tone: "Medium brown skin" },
  { id: "round", label: "Round", tone: "Deep brown skin" },
] as const;

export const hairstyles = [
  {
    id: "textured-crop",
    label: "Textured crop",
    detail: "A short, lived-in fringe with texture up top.",
  },
  {
    id: "side-part",
    label: "Side part",
    detail: "A clean part with the longer top swept to one side.",
  },
  {
    id: "curly-top",
    label: "Curly top",
    detail: "Defined volume above closely trimmed sides.",
  },
] as const;

export type FaceModel = (typeof faceModels)[number];
export type Hairstyle = (typeof hairstyles)[number];

export function bookingLook(model: unknown, style: unknown) {
  const face = faceModels.find((option) => option.id === model);
  const haircut = hairstyles.find((option) => option.id === style);
  return face && haircut
    ? `Style Lab reference: ${haircut.label} · ${face.label} model`
    : "";
}

export function presetPreview(model: FaceModel, style: Hairstyle) {
  return {
    kind: "preset" as const,
    portrait: "/style-lab/presets.webp",
    horizontal: `${(hairstyles.indexOf(style) / (hairstyles.length - 1)) * 100}%`,
    vertical: `${(faceModels.indexOf(model) / (faceModels.length - 1)) * 100}%`,
  };
}
