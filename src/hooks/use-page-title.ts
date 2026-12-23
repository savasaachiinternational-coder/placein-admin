"use client";

import { useEffect } from "react";

export function usePageTitle(title: string) {
  useEffect(() => {
    const apply = () => {
      const nodes = document.querySelectorAll("title");
      if (nodes.length === 1 && document.title === title) return;
      nodes.forEach((node, index) => { if (index > 0) node.remove(); });
      if (document.title !== title) document.title = title;
    };
    apply();
    const observer = new MutationObserver(apply);
    observer.observe(document.head, { childList: true, subtree: true, characterData: true });
    return () => observer.disconnect();
  }, [title]);
}
