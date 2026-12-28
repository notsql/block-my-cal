import type { GuestDraft } from "@bmc/models/guest";
import { useRef, useState } from "react";

import { client } from "@/utils/orpc";

interface Address {
  // What is saved for it, until the guest has said whether to go on with it.
  draft: GuestDraft | null;
  // Whether its saved draft is this page's own, or one the guest has been asked about.
  isSettled: boolean;
  proof?: string;
}

// What a right code gave: the form to fill in, or the booking the address already has.
interface Verified {
  // Opens the booking.
  bookingToken: string | null;
}

const NEW_ADDRESS: Address = { draft: null, isSettled: false };

// The same for every way of typing one address.
export const addressKey = (email: string): string => email.trim().toLowerCase();

export const isSameAddress = (one: string, other: string): boolean =>
  addressKey(one) === addressKey(other);

// Proving addresses with emailed codes. Each one proven is kept, with its proof.
export const useEmailCode = (slug: string) => {
  // The address gone on with, from its code being sent until the guest wants another.
  const [locked, setLocked] = useState<string | null>(null);
  // Tells an answer to an earlier check from one still wanted, even for the same address.
  const unlocks = useRef(0);
  const [addresses, setAddresses] = useState<Record<string, Address>>({});

  const update = (email: string, change: (address: Address) => Address) => {
    const key = addressKey(email);
    setAddresses((current) => ({
      ...current,
      [key]: change(current[key] ?? NEW_ADDRESS),
    }));
  };

  const forgetProof = (email: string) => {
    update(email, (address) => ({ ...address, proof: undefined }));
  };

  const send = async (email: string): Promise<void> => {
    await client.guestBooking.sendCode({ slug, email });
    // A new code undoes the proof its address already had.
    forgetProof(email);
  };

  // Null once the guest has gone back to the email, as any answer is then ignored. An address
  // with a booking is not kept as verified, so the form never opens for it.
  const verify = async (
    email: string,
    code: string
  ): Promise<Verified | null> => {
    const askedAt = unlocks.current;

    try {
      const { draft, hasBooking, proof } = await client.guestBooking.verifyCode(
        {
          slug,
          email,
          code,
        }
      );

      if (unlocks.current !== askedAt) {
        return null;
      }

      // Left out by a server older than this page.
      if (hasBooking) {
        return { bookingToken: proof };
      }

      update(email, ({ isSettled }) => ({
        draft: isSettled ? null : draft,
        isSettled,
        proof,
      }));

      return { bookingToken: null };
    } catch (error) {
      if (unlocks.current !== askedAt) {
        return null;
      }

      throw error;
    }
  };

  return {
    addressOf: (email: string): Address =>
      addresses[addressKey(email)] ?? NEW_ADDRESS,
    forgetProof,
    lock: setLocked,
    locked,
    send,
    // The address's saved draft needs no more asking about.
    settle: (email: string) => {
      update(email, (address) => ({
        ...address,
        draft: null,
        isSettled: true,
      }));
    },
    unlock: () => {
      unlocks.current += 1;
      setLocked(null);
    },
    verify,
  };
};

export type EmailCode = ReturnType<typeof useEmailCode>;
