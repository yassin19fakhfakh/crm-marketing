import { useMemo, useState } from "react";
import { getApiErrorMessage, getContactDetails } from "../api/audienceApi";

const normalizeContactId = (value) => {
  const parsed = Number(value);
  return Number.isInteger(parsed) && parsed > 0 ? parsed : null;
};

export default function useContactDetails() {
  const [selectedContactId,      setSelectedContactId]      = useState(null);
  const [selectedContactPreview, setSelectedContactPreview] = useState(null);
  const [detailsCache,           setDetailsCache]           = useState({});
  const [loadingContactId,       setLoadingContactId]       = useState(null);
  const [errorMessage,           setErrorMessage]           = useState("");

  const selectedDetails = useMemo(
    () => (selectedContactId ? detailsCache[selectedContactId] ?? null : null),
    [detailsCache, selectedContactId]
  );

  const isOpen    = selectedContactId !== null;
  const isLoading = selectedContactId !== null && loadingContactId === selectedContactId;

  const loadContactDetails = async (contactId, options = {}) => {
    const id = normalizeContactId(contactId);
    if (id === null) return;
    if (options.force !== true && detailsCache[id]) return;

    setLoadingContactId(id);
    setErrorMessage("");
    try {
      const details = await getContactDetails(id);
      setDetailsCache((prev) => ({ ...prev, [id]: details }));
    } catch (error) {
      setErrorMessage(getApiErrorMessage(error, "Unable to load contact details."));
    } finally {
      setLoadingContactId((cur) => (cur === id ? null : cur));
    }
  };

  const openContactDetails = async (contact) => {
    const id = normalizeContactId(contact?.contactId);
    if (id === null) return;
    setSelectedContactId(id);
    setSelectedContactPreview(contact || null);
    await loadContactDetails(id);
  };

  const closeContactDetails = () => {
    setSelectedContactId(null);
    setSelectedContactPreview(null);
    setErrorMessage("");
  };

  const retryLoadContactDetails = async () => {
    if (selectedContactId === null) return;
    await loadContactDetails(selectedContactId, { force: true });
  };

  return {
    isOpen, isLoading,
    selectedContactId, selectedContactPreview, selectedDetails, errorMessage,
    openContactDetails, closeContactDetails, retryLoadContactDetails,
  };
}
