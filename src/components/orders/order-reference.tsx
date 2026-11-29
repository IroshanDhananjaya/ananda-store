"use client";

import { useState, type FormEvent } from "react";
import { toast } from "@/lib/toast";
import { Button } from "@/components/ui/button";
import { Field, Input } from "@/components/ui/form";
import { Modal } from "@/components/ui/modal";
import { useAppStore } from "@/lib/store";
import type { Order } from "@/lib/types";

// The order's reference number is only known after the order is made (e.g. Raigam's order ref),
// so it is added or changed here at any time, also once the order is in stock.

function OrderReferenceForm({ order, onDone }: { order: Order; onDone: () => void }) {
  const setOrderReference = useAppStore((s) => s.setOrderReference);
  const [value, setValue] = useState(order.referenceNo);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    const result = await setOrderReference(order.id, value);
    if (!result.ok) return void toast.error(result.error);
    toast.success(value.trim() ? `Reference number saved for ${order.orderId}` : `Reference number removed from ${order.orderId}`);
    onDone();
  }

  return (
    <form id="order-reference-form" onSubmit={handleSubmit} noValidate>
      <Field label="Reference No." htmlFor="orderReferenceNo" hint="Leave empty to remove it.">
        <Input
          id="orderReferenceNo"
          value={value}
          onChange={(e) => setValue(e.target.value)}
          maxLength={100}
          autoFocus
          autoComplete="off"
          placeholder="e.g. SO-123456"
        />
      </Field>
    </form>
  );
}

export function OrderReferenceDialog({ order, open, onClose }: { order: Order; open: boolean; onClose: () => void }) {
  return (
    <Modal
      open={open}
      onClose={onClose}
      size="sm"
      title={order.referenceNo ? `Edit reference number for ${order.orderId}` : `Add reference number to ${order.orderId}`}
      footer={
        <>
          <Button variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" form="order-reference-form">
            Save
          </Button>
        </>
      }
    >
      {/* Modal mounts this only while open, so it starts from the saved value each time */}
      <OrderReferenceForm order={order} onDone={onClose} />
    </Modal>
  );
}
