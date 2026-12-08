export const faceModels = [
  { id: "oval", label: "Oval", tone: "Light warm skin" },
  { id: "square", label: "Square", tone: "Medium brown skin" },
  { id: "round", label: "Round", tone: "Deep brown skin" },
  { id: "heart", label: "Heart", tone: "Light olive skin" },
  { id: "angular-oval", label: "Angular oval", tone: "Deep brown skin" },
  { id: "oblong", label: "Oblong", tone: "Medium tan skin" },
] as const;

export const hairstyles = [
  {
    id: "textured-crop",
    label: "Textured crop",
    length: "Short",
    detail: "A short, lived-in fringe with texture up top.",
  },
  {
    id: "side-part",
    label: "Side part",
    length: "Short",
    detail: "A clean part with the longer top swept to one side.",
  },
  {
    id: "curly-top",
    label: "Curly top",
    length: "Short",
    detail: "Defined volume above closely trimmed sides.",
  },
  { id: "soft-crop", label: "Soft crop", length: "Short", detail: "Soft texture through the crown, with the ears exposed." },
  { id: "chin-length", label: "Chin-length layers", length: "Medium", detail: "Layers skim the jaw and frame the cheekbones." },
  { id: "long-layers", label: "Long layers", length: "Long", detail: "Face-framing lengths fall past the shoulders." },
] as const;

export type FaceModel = (typeof faceModels)[number];
export type Hairstyle = (typeof hairstyles)[number];

export function modelStyles(model: FaceModel) {
  return faceModels.indexOf(model) < 3 ? hairstyles.slice(0, 3) : hairstyles.slice(3);
}

export function bookingLook(model: unknown, style: unknown) {
  const face = faceModels.find((option) => option.id === model);
  const haircut = hairstyles.find((option) => option.id === style);
  return face && haircut && modelStyles(face).includes(haircut)
    ? `Style Lab reference: ${haircut.label} · ${face.label} model`
    : "";
}

export function presetPreview(model: FaceModel, style: Hairstyle) {
  return {
    kind: "preset" as const,
    portrait: faceModels.indexOf(model) < 3 ? "/style-lab/presets.webp" : "/style-lab/collection.webp",
    horizontal: `${(hairstyles.indexOf(style) % 3) * 50}%`,
    vertical: `${(faceModels.indexOf(model) % 3) * 50}%`,
  };
}
