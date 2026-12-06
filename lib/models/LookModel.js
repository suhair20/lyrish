import mongoose from "mongoose";

const ObjectId = mongoose.Schema.Types.ObjectId;

/**
 * A styled look for the homepage lookbook: one full-length photo of a model, with
 * numbered pins on the pieces she is wearing. Each pin links to a product.
 *
 * Photos look best as cut-outs (transparent background, feet at the bottom edge), so
 * every model stands in the same studio. Set `cutout: false` for an ordinary photo;
 * it is then shown framed, as a card.
 */
const LookSchema = new mongoose.Schema(
  {
    title: { type: String, required: true, trim: true },
    image: {
      url: { type: String, required: true },
      public_id: String,
      /** Pixel size of the photo; its shape decides how wide the figure is drawn. */
      width: { type: Number, required: true },
      height: { type: Number, required: true },
    },
    cutout: { type: Boolean, default: true },
    pieces: [
      {
        product: { type: ObjectId, ref: "productModel", required: true },
        /** Pin position on the photo, in % of its width (x) and height (y). */
        x: { type: Number, min: 0, max: 100, required: true },
        y: { type: Number, min: 0, max: 100, required: true },
      },
    ],
    /** Lower comes first. */
    order: { type: Number, default: 0 },
    is_active: { type: Boolean, default: true },
  },
  { timestamps: true }
);

export default mongoose.models.LookModel || mongoose.model("LookModel", LookSchema);
