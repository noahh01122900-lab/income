import { ImageResponse } from "next/og";

/** App icon: yellow coin with a wrench on the shop's red. Drawn, no image files. */
export function iconResponse(size: number) {
  const coin = Math.round(size * 0.62);
  const wrench = Math.round(size * 0.36);
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          background: "#c4161c",
        }}
      >
        <div
          style={{
            width: coin,
            height: coin,
            borderRadius: "50%",
            background: "#ffc629",
            border: `${Math.max(2, Math.round(size * 0.025))}px solid #ffffff`,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          <svg width={wrench} height={wrench} viewBox="0 0 24 24">
            <path
              fill="#8a0e12"
              d="M22.7 19l-9.1-9.1c.9-2.3.4-5-1.5-6.9-2-2-5-2.4-7.4-1.3L9 6 6 9 1.6 4.7C.4 7.1.9 10.1 2.9 12.1c1.9 1.9 4.6 2.4 6.9 1.5l9.1 9.1c.4.4 1 .4 1.4 0l2.3-2.3c.5-.4.5-1.1.1-1.4z"
            />
          </svg>
        </div>
      </div>
    ),
    { width: size, height: size },
  );
}
