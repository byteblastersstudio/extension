import React, { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useDispatch, useSelector } from "react-redux";
import {
  addMemo,
  deleteMemo,
  loadMemos,
  selectMemos,
} from "../../store/memoSlice";
import EmptyNotes from "./Notes/EmptyNotes";
import NonEmptyNotes from "./Notes/NonEmptyNotes";

const MemoPage: React.FC = () => {
  const dispatch = useDispatch();
  const memos = useSelector(selectMemos);
  const [currentMemo, setCurrentMemo] = React.useState<string>("");
  const [searchTerm, setSearchTerm] = useState("");
  const [showFilterModal, setShowFilterModal] = useState(false);
  // Load saved memos on component mount
  const navigate = useNavigate();
  useEffect(() => {
    // only load *once*, and only if we haven't already got anything
    if (memos.length === 0) {
      chrome.storage.local.get(["memos"], (result) => {
        if (result.memos) {
          dispatch(loadMemos(result.memos));
        }
      });
    }
  }, []);

  // Save memos to storage whenever Redux state changes
  useEffect(() => {
    chrome.storage.local.set({ memos });
  }, [memos]);

  const handleSaveMemo = () => {
    if (currentMemo.trim()) {
      const newMemo = {
        id: Date.now().toString(),
        text: currentMemo,
        date: new Date().toLocaleString(),
      };
      dispatch(addMemo(newMemo));
      setCurrentMemo("");
    }
  };

  const handleDeleteMemo = (id: string) => {
    dispatch(deleteMemo(id));
  };

  return (
    <>
      {memos.length === 0 ? (
        <EmptyNotes></EmptyNotes> // ✅ show empty state
      ) : (
        <NonEmptyNotes></NonEmptyNotes>
      )}
    </>
  );
};

export default MemoPage;
