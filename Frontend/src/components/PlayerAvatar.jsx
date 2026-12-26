import { useEffect, useState } from "react";

function PlayerAvatar({ src, name, className = "h-11 w-11" }) {
  const [imgFailed, setImgFailed] = useState(false);

  useEffect(() => {
    setImgFailed(false);
  }, [src]);

  const showImage = Boolean(src) && !imgFailed;

  return (
    <div
      className={`${className} shrink-0 overflow-hidden rounded-full border border-slate-200 bg-slate-200 flex items-center justify-center`}
      title={name}
    >
      {showImage ? (
        <img
          src={src}
          alt={name}
          onError={() => setImgFailed(true)}
          className="h-full w-full object-cover object-top"
        />
      ) : (
        <svg
          viewBox="0 0 24 24"
          className="h-7 w-7 text-slate-500"
          fill="currentColor"
          aria-hidden="true"
        >
          <path d="M12 12c2.76 0 5-2.24 5-5s-2.24-5-5-5-5 2.24-5 5 2.24 5 5 5zm0 2c-3.33 0-10 1.67-10 5v3h20v-3c0-3.33-6.67-5-10-5z" />
        </svg>
      )}
    </div>
  );
}

export default PlayerAvatar;
