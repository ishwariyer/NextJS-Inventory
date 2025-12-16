"use server"

import { redirect } from "next/navigation";
import { getCurrentUser } from "../auth"
import { prisma } from "../prism";
import { z } from "zod";

const ProductSchema = z.object({
  name: z.string().min(1, "Name is required").trim(),
  price: z.coerce.number().positive("Price must be greater than 0"),
  quantity: z.coerce.number().int().nonnegative("Quantity must be non-negative"),
  sku: z.string().trim().optional().transform(val => val === "" ? undefined : val),
  lowStockAt: z.coerce.number().int().nonnegative().optional().nullable()
    .transform(val => val === null || val === 0 ? undefined : val),
});

export async function deleteProduct(formData: FormData) {
  try {
    const user = await getCurrentUser();
    const id = String(formData.get("id") || "");

    if (!id) {
      throw new Error("Product ID is required");
    }

    await prisma.product.deleteMany({
      where: { id: id, userId: user.id },
    });
  } catch (error) {
    console.error("Delete product error:", error);
    throw new Error(`Failed to delete product: ${error instanceof Error ? error.message : 'Unknown error'}`);
  }
}

export async function createProduct(formData: FormData) {
  try {
    // Get current user
    const user = await getCurrentUser();
    
    if (!user || !user.id) {
      throw new Error("User not authenticated");
    }

    console.log("User ID:", user.id);

    // Get form data
    const rawData = {
      name: formData.get("name"),
      price: formData.get("price"),
      quantity: formData.get("quantity"),
      sku: formData.get("sku"),
      lowStockAt: formData.get("lowStockAt"),
    };

    console.log("Raw form data:", rawData);

    // Validate with Zod
    const parsed = ProductSchema.safeParse(rawData);

    if (!parsed.success) {
      console.error("Validation errors:", parsed.error.flatten());
      throw new Error(`Validation failed: ${JSON.stringify(parsed.error.flatten().fieldErrors)}`);
    }

    console.log("Parsed data:", parsed.data);

    // Create product
    const product = await prisma.product.create({
      data: {
        ...parsed.data,
        userId: user.id,
      },
    });

    console.log("Product created successfully:", product);

  } catch (error) {
    console.error("Create product error:", error);
    
    // Don't redirect on error, throw it so the user can see what went wrong
    if (error instanceof Error) {
      throw new Error(`Failed to create product: ${error.message}`);
    }
    throw new Error("Failed to create product: Unknown error");
  }

  // Only redirect on success
  redirect("/inventory");
}