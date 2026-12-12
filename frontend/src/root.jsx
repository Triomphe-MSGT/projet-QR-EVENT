import React from "react";
import App from "./App";
import { QueryClientProvider } from "@tanstack/react-query";
import { Provider } from "react-redux";
import { store } from "./app/store";
import { GoogleOAuthProvider } from "@react-oauth/google";
import { SocketProvider } from "./context/SocketContext";
import { queryClient } from "./app/queryClient";
import { GOOGLE_WEB_CLIENT_ID as clientId } from "./config/google";
import AppErrorBoundary from "./components/AppErrorBoundary";

/** Application et ses fournisseurs (chargés une fois la langue prête, voir main.jsx). */
const Root = () => (
  <React.StrictMode>
    <Provider store={store}>
      <QueryClientProvider client={queryClient}>
        <GoogleOAuthProvider clientId={clientId}>
          <SocketProvider>
            <AppErrorBoundary>
              <App />
            </AppErrorBoundary>
          </SocketProvider>
        </GoogleOAuthProvider>
      </QueryClientProvider>
    </Provider>
  </React.StrictMode>
);

export default Root;
