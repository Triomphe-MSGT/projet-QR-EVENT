import { Navigate } from "react-router-dom";

/** L'ancien profil organisateur est fusionné dans la page Profil commune. */
const OrganizerProfile = () => <Navigate to="/user-profile" replace />;

export default OrganizerProfile;
