import { apiRequestJson } from "../../shared/api/http";

export type Category = {
  id: number;
  name: string;
};

export async function fetchCategories(): Promise<Category[]> {
  return apiRequestJson<Category[]>("/categories");
}
