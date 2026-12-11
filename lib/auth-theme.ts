import type { Viewport } from "next";

/**
 * Pink the auth pages fade into at their top and bottom edges. It is also their
 * theme color, which Safari (status bar, toolbar strip) and Android Chrome
 * (address bar) paint around the page: the same color keeps the glow seamless.
 */
export const AUTH_EDGE_COLOR = "#fde3e6";

export const authViewport: Viewport = { themeColor: AUTH_EDGE_COLOR };
