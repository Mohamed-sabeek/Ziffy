import { storage } from "../firebaseConfig";
import { ref, uploadBytes, getDownloadURL } from "firebase/storage";

export const uploadImageAsync = async (uri: string, path: string) => {
  const response = await fetch(uri);
  const blob = await response.blob();

  const imageRef = ref(storage, path);
  await uploadBytes(imageRef, blob);

  const downloadUrl = await getDownloadURL(imageRef);
  return downloadUrl;
};
