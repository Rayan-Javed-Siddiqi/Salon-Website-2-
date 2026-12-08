"use client";

import { SelfiePreview } from "./selfie-preview";
import Link from "next/link";
import { useId, useState, type CSSProperties } from "react";
import {
  faceModels,
  hairstyles,
  modelStyles,
  presetPreview,
  type FaceModel,
  type Hairstyle,
} from "../lib/style-lab";

function Portrait({
  model,
  style,
  previousStyle,
}: {
  model: FaceModel;
  style: Hairstyle;
  previousStyle: Hairstyle;
}) {
  const preview = presetPreview(model, style);
  const position = {
    "--lab-portrait": `url("${preview.portrait}")`,
    "--lab-model-row": preview.vertical,
    "--lab-style-column": preview.horizontal,
  } as CSSProperties;

  return (
    <div
      className="style-lab-portrait"
      data-full-look={preview.portrait.endsWith("collection.webp")}
      style={position}
      role="img"
      aria-label={`Generated portrait. ${model.label} face, ${model.tone.toLowerCase()}, ${style.label.toLowerCase()} haircut.`}
    >
      <span aria-hidden="true" className="style-lab-portrait-base" />
      {style.id !== previousStyle.id && (
        <span
          aria-hidden="true"
          className="style-lab-portrait-look style-lab-portrait-previous"
          key={`previous-${style.id}`}
          style={
            {
              "--lab-style-column": presetPreview(model, previousStyle)
                .horizontal,
            } as CSSProperties
          }
        />
      )}
      <span
        aria-hidden="true"
        className="style-lab-portrait-look"
        key={style.id}
      />
    </div>
  );
}

export function StyleLab() {
  const [model, setModel] = useState<FaceModel>(faceModels[3]);
  const [style, setStyle] = useState<Hairstyle>(hairstyles[3]);
  const [previousStyle, setPreviousStyle] = useState(style);
  const group = useId();

  return (
    <div className="style-lab-composition">
      <figure className="style-lab-glass style-lab-figure">
        <Portrait
          model={model}
          style={style}
          previousStyle={previousStyle}
          key={model.id}
        />
        <figcaption>Generated preview · {model.label} face</figcaption>
      </figure>

      <div className="style-lab-glass style-lab-controls">
        <div>
          <h1>Style Lab</h1>
          <p className="style-lab-lede">Try a haircut before you book.</p>
        </div>

        <fieldset>
          <legend>Explore on models</legend>
          <div className="style-lab-models">
            {faceModels.map((option) => (
              <label key={option.id}>
                <input
                  type="radio"
                  name={`${group}-model`}
                  checked={model.id === option.id}
                  onChange={() => {
                    const nextStyle = modelStyles(option)[modelStyles(model).indexOf(style)];
                    setModel(option);
                    setStyle(nextStyle);
                    setPreviousStyle(nextStyle);
                  }}
                />
                <span>
                  <i aria-hidden="true" className="model-swatch" style={{
                    backgroundImage: `url(${presetPreview(option, modelStyles(option)[0]).portrait})`,
                    backgroundPosition: `0% ${presetPreview(option, modelStyles(option)[0]).vertical}`,
                  }} />
                  {option.label}
                  <small>{option.tone}</small>
                </span>
              </label>
            ))}
          </div>
        </fieldset>

        <fieldset>
          <legend>Hairstyle</legend>
          <div className="style-lab-styles">
            {modelStyles(model).map((option) => (
              <label key={option.id}>
                <input
                  type="radio"
                  name={`${group}-hairstyle`}
                  checked={style.id === option.id}
                  onChange={() => {
                    setPreviousStyle(style);
                    setStyle(option);
                  }}
                />
                <span>{option.label}<small>{option.length}</small></span>
              </label>
            ))}
          </div>
          <p className="style-lab-detail" aria-live="polite">
            {style.detail}
          </p>
        </fieldset>

        <Link
          className="section-button style-lab-book"
          href={{
            pathname: "/",
            query: { service: "haircut", model: model.id, look: style.id },
            hash: "booking",
          }}
        >
          Book this look <span aria-hidden="true">↗</span>
        </Link>
        <SelfiePreview />
      </div>
    </div>
  );
}
