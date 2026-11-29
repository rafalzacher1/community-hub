import React from "react";
import { Dialog, DialogPanel, DialogTitle } from "@headlessui/react";
import Button from "./Button";

type ModalProps = {
  open: boolean;
  onClose: () => void;
  title?: string;
  message?: string;
  children?: React.ReactNode;
};

/**
 * Reusable modal dialog.
 * Use `message` for simple text + OK button; use `children` for custom content.
 */
export default function Modal({ open, onClose, title, message, children }: ModalProps) {
  return (
    <Dialog open={open} onClose={onClose} className="relative z-50">
      <div className="fixed inset-0 flex w-screen items-center justify-center bg-black/50 p-4">
        <DialogPanel className="w-full max-w-md rounded-xl bg-white p-6 shadow-lg">
          {title != null && title !== "" && (
            <DialogTitle className="text-lg font-sans font-semibold text-gray-900">
              {title}
            </DialogTitle>
          )}
          {message != null ? (
            <>
              <p className="mt-2 text-sm text-gray-600">{message}</p>
              <div className="mt-6 flex justify-end">
                <Button type="button" variant="primary" onClick={onClose}>
                  OK
                </Button>
              </div>
            </>
          ) : (
            children
          )}
        </DialogPanel>
      </div>
    </Dialog>
  );
}