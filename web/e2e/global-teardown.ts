import { compose } from "./stack";

export default function globalTeardown() {
  compose(["down", "--volumes", "--remove-orphans"]);
}
