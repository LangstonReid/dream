import type { SupabaseClient } from "@supabase/supabase-js";

import type { ServiceResult } from "./users.service";

export interface Coupon {
  id: string;
  code: string;
  isActive: boolean;
  expiresAt: string | null;
  createdAt: string;
}

export const couponsService = {
  /**
   * Validates a coupon code. Returns the coupon if valid, null data + error if not.
   */
  async validateCoupon(
    supabase: SupabaseClient,
    code: string,
  ): Promise<ServiceResult<Coupon>> {
    const { data, error } = await supabase
      .from("coupons")
      .select("*")
      .eq("code", code.trim().toUpperCase())
      .eq("is_active", true)
      .single();

    if (error || !data) {
      return {
        data: null,
        error: "This coupon code is invalid or has expired.",
      };
    }

    // Check expiry
    if (data.expires_at && new Date(data.expires_at) < new Date()) {
      return {
        data: null,
        error: "This coupon code is invalid or has expired.",
      };
    }

    return {
      data: {
        id: data.id,
        code: data.code,
        isActive: data.is_active,
        expiresAt: data.expires_at,
        createdAt: data.created_at,
      },
      error: null,
    };
  },
};
