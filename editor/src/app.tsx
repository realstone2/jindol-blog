import { useEffect, useMemo, useState } from "react";
import { GitHub } from "./github";
import { LoginPage } from "./login-page";
import { PostListPage } from "./post-list-page";
import { EditorPage } from "./editor-page";
import type { PostStatus } from "./posts";

const TOKEN_KEY = "jindol-editor-token";

type Route =
  | { name: "list" }
  | { name: "new" }
  | { name: "edit"; status: PostStatus; slug: string };

function parseHash(hash: string): Route {
  const [, page, status, slug] = hash.replace(/^#/, "").split("/");
  if (page === "new") return { name: "new" };
  if (page === "edit" && (status === "draft" || status === "published") && slug) {
    return { name: "edit", status, slug };
  }
  return { name: "list" };
}

export function navigate(path: string) {
  window.location.hash = path;
}

export function App() {
  const [token, setToken] = useState(() => localStorage.getItem(TOKEN_KEY));
  const [route, setRoute] = useState(() => parseHash(window.location.hash));
  const github = useMemo(() => (token ? new GitHub(token) : null), [token]);

  useEffect(() => {
    const onHash = () => setRoute(parseHash(window.location.hash));
    window.addEventListener("hashchange", onHash);
    return () => window.removeEventListener("hashchange", onHash);
  }, []);

  if (!github) {
    return (
      <LoginPage
        onLogin={(value) => {
          localStorage.setItem(TOKEN_KEY, value);
          setToken(value);
        }}
      />
    );
  }

  const logout = () => {
    localStorage.removeItem(TOKEN_KEY);
    setToken(null);
  };

  switch (route.name) {
    case "list":
      return <PostListPage github={github} onLogout={logout} />;
    case "new":
      return <EditorPage key="new" github={github} />;
    case "edit":
      return (
        <EditorPage key={`${route.status}/${route.slug}`} github={github} slug={route.slug} status={route.status} />
      );
  }
}
