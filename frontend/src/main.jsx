import React from "react";
import ReactDOM from "react-dom/client";
import App from "./App";
import "@fontsource-variable/inter";
import "@fontsource-variable/bricolage-grotesque";
import "./index.css";
import { QueryClientProvider } from "@tanstack/react-query";
import { Provider } from "react-redux";
import { store } from "./app/store";
import { initTheme } from "./features/theme/theme";
import { GoogleOAuthProvider } from "@react-oauth/google";
import { SocketProvider } from "./context/SocketContext";
import { queryClient } from "./app/queryClient";

const clientId = "282777767077-5b5qposkepee839oirk2jvrcp7si14v7.apps.googleusercontent.com";

// Thème (clair, sombre ou comme le téléphone) appliqué avant le premier affichage
initTheme();

ReactDOM.createRoot(document.getElementById("root")).render(
  <React.StrictMode>
    <Provider store={store}>
      <QueryClientProvider client={queryClient}>
        {/* <LanguageProvider> */}
          <GoogleOAuthProvider clientId={clientId}>
            <SocketProvider>
              <App />
            </SocketProvider>
          </GoogleOAuthProvider>
        {/* </LanguageProvider> */}
      </QueryClientProvider>
    </Provider>
  </React.StrictMode>
);
