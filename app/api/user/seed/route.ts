import { NextResponse } from "next/server";
import dbConnect from "@/lib/db";
import Category from "@/lib/models/CategoryModel.js";
import Product from "@/lib/models/product.Model.js";

export const dynamic = "force-dynamic";

/**
 * Dev helper: seeds sample categories/products if the DB is empty.
 * GET /api/user/seed
 */
export async function GET() {
  if (process.env.NODE_ENV === "production") {
    return NextResponse.json({ message: "Not found" }, { status: 404 });
  }
  try {
    await dbConnect();

    let categories = await Category.find();
    if (!categories.length) {
      categories = await Category.insertMany([
        {
          name: "Party Dresses",
          description: "Evening and occasion-ready looks",
          is_list: true,
        },
        {
          name: "Ethnic Wear",
          description: "Kurtis, festive sets and traditional silhouettes",
          is_list: true,
        },
        {
          name: "Casual Dresses",
          description: "Everyday dresses and soft daywear",
          is_list: true,
        },
      ]);
    } else {
      await Category.updateMany({}, { $set: { is_list: true } });
      categories = await Category.find();
    }

    let products = await Product.find();
    if (!products.length) {
      const samples = [
        {
          name: "Rose Satin Slip Dress",
          description: "A fluid satin slip with a soft rose finish — made for evenings out.",
          price: 3499,
          mrp: 4499,
          stock: 40,
          category: categories[0]?._id || categories[0]._id,
          images: [
            {
              url: "https://images.unsplash.com/photo-1595777457583-95e059d581b8?auto=format&fit=crop&w=800&q=80",
              public_id: "seed/satin-slip",
            },
          ],
          is_active: true,
        },
        {
          name: "Ivory Floral Maxi",
          description: "Airy floral maxi with a gentle sway — perfect for daytime plans.",
          price: 2999,
          mrp: 3799,
          stock: 35,
          category: categories[2]?._id || categories[0]._id,
          images: [
            {
              url: "https://images.unsplash.com/photo-1515372039744-b8f02a3ae446?auto=format&fit=crop&w=800&q=80",
              public_id: "seed/floral-maxi",
            },
          ],
          is_active: true,
        },
        {
          name: "Embroidered Anarkali Set",
          description: "Festive ethnic silhouette with delicate embroidery and soft lining.",
          price: 5499,
          mrp: 6999,
          stock: 25,
          category: categories[1]?._id || categories[0]._id,
          images: [
            {
              url: "https://images.unsplash.com/photo-1610030469983-98e550d6193c?auto=format&fit=crop&w=800&q=80",
              public_id: "seed/anarkali",
            },
          ],
          is_active: true,
        },
        {
          name: "Black Cocktail Midi",
          description: "Structured midi with a clean neckline — your go-to party dress.",
          price: 3999,
          mrp: 4999,
          stock: 30,
          category: categories[0]?._id || categories[0]._id,
          images: [
            {
              url: "https://images.unsplash.com/photo-1566174053879-31528523f8ae?auto=format&fit=crop&w=800&q=80",
              public_id: "seed/cocktail-midi",
            },
          ],
          is_active: true,
        },
        {
          name: "Sage Linen Day Dress",
          description: "Breathable linen blend for easy weekends and soft city walks.",
          price: 2499,
          mrp: 3199,
          stock: 45,
          category: categories[2]?._id || categories[0]._id,
          images: [
            {
              url: "https://images.unsplash.com/photo-1496747611176-843222e1e57c?auto=format&fit=crop&w=800&q=80",
              public_id: "seed/linen-day",
            },
          ],
          is_active: true,
        },
        {
          name: "Blush Georgette Kurti",
          description: "Lightweight georgette with a flattering flare — ethnic ease elevated.",
          price: 2199,
          mrp: 2799,
          stock: 50,
          category: categories[1]?._id || categories[0]._id,
          images: [
            {
              url: "https://images.unsplash.com/photo-1583391733956-3750e0ff4e8b?auto=format&fit=crop&w=800&q=80",
              public_id: "seed/georgette-kurti",
            },
          ],
          is_active: true,
        },
      ];

      products = await Product.insertMany(samples);
    } else {
      await Product.updateMany({}, { $set: { is_active: true } });
      products = await Product.find();
    }

    return NextResponse.json({
      success: true,
      message: "Lyrish store data ready",
      categories: categories.length,
      products: products.length,
    });
  } catch (error: any) {
    return NextResponse.json(
      { success: false, message: error.message },
      { status: 500 }
    );
  }
}
