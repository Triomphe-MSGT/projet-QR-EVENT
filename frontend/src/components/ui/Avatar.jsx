import { useState } from "react";
import { resolveMediaUrl } from "../../utils/mediaUrl";

/** Photo de profil ronde, ou initiale sur fond orange clair. */
const Avatar = ({ user, size = 36, className = "" }) => {
  const [failed, setFailed] = useState(false);
  const name = user?.name || user?.nom || "U";
  const src = resolveMediaUrl(user?.image || user?.profilePicture);
  const style = { width: size, height: size, fontSize: size * 0.42 };
  if (src && !failed) {
    return <img src={src} alt="" style={style} onError={() => setFailed(true)} className={`rounded-full object-cover ${className}`} />;
  }
  return (
    <span style={style} className={`inline-flex items-center justify-center rounded-full bg-sunset font-display font-bold text-white ${className}`}>
      {name.charAt(0).toUpperCase()}
    </span>
  );
};

export default Avatar;
