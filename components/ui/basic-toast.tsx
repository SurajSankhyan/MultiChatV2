"use client";

import { Toast, Toaster, createToaster } from "@ark-ui/react/toast";
import { Portal } from "@ark-ui/react/portal";
import { X } from "lucide-react";

const toaster = createToaster({
  placement: "bottom-end",
  gap: 16,
  overlap: true,
});

export default function ToastBasic() {
  return (
    <div className="bg-[#0d0d0d] border border-white/[0.12] w-full px-4 py-12 rounded-xl flex flex-col items-center">
      <button
        type="button"
        onClick={() =>
          toaster.create({
            title: "Welcome!",
            description: "Your account has been created successfully.",
            type: "success",
          })
        }
        className="px-4 py-2 bg-white text-black rounded-lg hover:bg-zinc-200 transition-colors text-sm font-bold"
      >
        Show Toast
      </button>

      <Portal>
        <Toaster toaster={toaster}>
          {(toast) => (
            <Toast.Root className="bg-[#0d0d0d] text-white rounded-xl shadow-[0_12px_36px_-5px_rgba(0,0,0,0.9),inset_0_1px_0_rgba(255,255,255,0.08)] border border-white/[0.12] min-w-80 p-4 relative overflow-anywhere transition-all duration-300 ease-default will-change-transform h-(--height) opacity-(--opacity) translate-x-(--x) translate-y-(--y) scale-(--scale) z-[99999]">
              <Toast.Title className="text-white font-semibold text-sm">
                {toast.title}
              </Toast.Title>
              <Toast.Description className="text-zinc-400 text-sm mt-1">
                {toast.description}
              </Toast.Description>
              <Toast.CloseTrigger className="absolute top-3 right-3 p-1 hover:bg-white/10 rounded transition-colors text-zinc-400 hover:text-white">
                <X className="w-3 h-3" />
              </Toast.CloseTrigger>
            </Toast.Root>
          )}
        </Toaster>
      </Portal>
    </div>
  );
}
