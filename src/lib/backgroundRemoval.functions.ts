import { createServerFn } from "@tanstack/react-start";
import { editImage, GatewayError, PaymentRequiredError, RateLimitError } from "@lovable.dev/ai-gateway";
import { z } from "zod";

const MAX_IMAGE_CHARS = 12_000_000;
const PNG_PREFIX = "data:image/png;base64,";

const inputSchema = z.object({
  /** PNG data URL of the image, already scaled to width x height */
  image: z.string().startsWith(PNG_PREFIX).max(MAX_IMAGE_CHARS),
  width: z.number().int().min(256).max(3840).multipleOf(16),
  height: z.number().int().min(256).max(3840).multipleOf(16),
});

export type AiCutoutResult = { ok: true; image: string } | { ok: false; error: string };

/**
 * Asks the image model for the same picture on a transparent background. The editor
 * only uses the result's transparency as a mask, so the original pixels are kept.
 */
export const cutOutSubjectWithAi = createServerFn({ method: "POST" })
  .inputValidator((data) => inputSchema.parse(data))
  .handler(async ({ data }): Promise<AiCutoutResult> => {
    const bytes = Uint8Array.from(atob(data.image.slice(PNG_PREFIX.length)), (char) =>
      char.charCodeAt(0),
    );
    try {
      const response = await editImage({
        model: "openai/gpt-image-2.5-sunburst",
        image: new File([bytes], "image.png", { type: "image/png" }),
        prompt:
          "Remove the background completely and make it transparent. Keep the main subject exactly as it is: same position, same size, same shape and same details. Do not move, crop, redraw or restyle anything.",
        background: "transparent",
        output_format: "png",
        size: `${data.width}x${data.height}`,
        quality: "medium",
        n: 1,
      });
      const encoded = response.data?.[0]?.b64_json;
      if (!encoded) return { ok: false, error: "The AI did not return an image. Please try again." };
      return { ok: true, image: `${PNG_PREFIX}${encoded}` };
    } catch (error) {
      if (error instanceof PaymentRequiredError) {
        return { ok: false, error: "AI background removal is out of credits." };
      }
      if (error instanceof RateLimitError) {
        return { ok: false, error: "The AI is busy right now. Please try again in a moment." };
      }
      if (error instanceof GatewayError) {
        console.error("AI background removal failed", error.code, error.httpStatus, error.ids);
        return { ok: false, error: "AI background removal failed. Please try again." };
      }
      throw error;
    }
  });
