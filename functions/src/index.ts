import { initializeApp } from "firebase-admin/app";
initializeApp();

export { onUserCreate, onUserDelete } from "./auth";
export { setUserRole, approveUser, listUsers } from "./admin";
export { transitionTask } from "./tasks";
