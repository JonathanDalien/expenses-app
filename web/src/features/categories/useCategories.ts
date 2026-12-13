import { useEffect, useState } from "react";
import { fetchCategories, type Category } from "./api";

export type CategoriesState =
  | { status: "loading" }
  | { status: "error" }
  | { status: "ready"; categories: Category[] };

export function useCategories(): CategoriesState {
  const [state, setState] = useState<CategoriesState>({ status: "loading" });

  useEffect(() => {
    let active = true;
    fetchCategories()
      .then((categories) => {
        if (active) setState({ status: "ready", categories });
      })
      .catch(() => {
        if (active) setState({ status: "error" });
      });
    return () => {
      active = false;
    };
  }, []);

  return state;
}
