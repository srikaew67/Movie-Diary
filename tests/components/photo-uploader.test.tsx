import * as React from "react";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

const mockCreateClient = vi.fn();

vi.mock("@/lib/supabase/client", () => ({
  createClient: () => mockCreateClient(),
}));

import {
  PhotoUploader,
  type UploadedPhotoItem,
} from "@/components/photo-uploader";

function makeFile(name: string, type: string, size = 2048): File {
  const bytes = new Uint8Array(Math.min(size, 64));
  const file = new File([bytes], name, { type });
  Object.defineProperty(file, "size", { value: size });
  return file;
}

function StatefulUploader({
  mode,
  maxFiles,
  existingCount = 0,
  initialValue = [],
  onValueChange,
}: {
  mode: "poster" | "entry";
  maxFiles?: number;
  existingCount?: number;
  initialValue?: UploadedPhotoItem[];
  onValueChange?: (items: UploadedPhotoItem[]) => void;
}) {
  const [items, setItems] = React.useState<UploadedPhotoItem[]>(initialValue);
  return (
    <PhotoUploader
      mode={mode}
      maxFiles={maxFiles}
      existingCount={existingCount}
      value={items}
      onChange={(next) => {
        setItems(next);
        onValueChange?.(next);
      }}
    />
  );
}

describe("PhotoUploader", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.stubGlobal(
      "URL",
      Object.assign(URL, {
        createObjectURL: vi.fn(() => "blob:http://localhost/preview-1"),
        revokeObjectURL: vi.fn(),
      }),
    );
  });

  it("blocks disallowed MIME types (e.g. image/svg+xml) before calling Supabase upload", async () => {
    const upload = vi.fn();
    mockCreateClient.mockReturnValue({
      auth: { getUser: vi.fn() },
      storage: { from: vi.fn(() => ({ upload })) },
    });

    render(<StatefulUploader mode="entry" />);

    const input = screen.getByLabelText(/upload photos/i) as HTMLInputElement;
    const svgFile = makeFile("xss.svg", "image/svg+xml", 1024);

    fireEvent.change(input, { target: { files: [svgFile] } });

    expect(await screen.findByRole("alert")).toHaveTextContent(
      /supported image format/i,
    );
    expect(mockCreateClient).not.toHaveBeenCalled();
    expect(upload).not.toHaveBeenCalled();
  });

  it("enforces remaining slots with existingCount before uploading", async () => {
    const upload = vi.fn();
    mockCreateClient.mockReturnValue({
      auth: { getUser: vi.fn() },
      storage: { from: vi.fn(() => ({ upload })) },
    });

    render(<StatefulUploader mode="entry" maxFiles={5} existingCount={4} />);

    const input = screen.getByLabelText(/upload photos/i) as HTMLInputElement;
    fireEvent.change(input, {
      target: {
        files: [
          makeFile("one.jpg", "image/jpeg"),
          makeFile("two.jpg", "image/jpeg"),
        ],
      },
    });

    expect(await screen.findByRole("alert")).toHaveTextContent(/5/);
    expect(upload).not.toHaveBeenCalled();
  });

  it("uploads valid entry photos to diary-media, previews them, edits captions, and supports removal", async () => {
    const user = userEvent.setup();
    const upload = vi.fn().mockResolvedValue({ error: null });
    const remove = vi.fn().mockResolvedValue({ error: null });
    const from = vi.fn(() => ({ upload, remove }));

    mockCreateClient.mockReturnValue({
      auth: {
        getUser: vi.fn().mockResolvedValue({
          data: { user: { id: "user-abc" } },
          error: null,
        }),
      },
      storage: { from },
    });

    const onValueChange = vi.fn();
    render(<StatefulUploader mode="entry" onValueChange={onValueChange} />);

    const input = screen.getByLabelText(/upload photos/i) as HTMLInputElement;
    const photo = makeFile("tickets.png", "image/png", 4096);

    fireEvent.change(input, { target: { files: [photo] } });

    const cropDialog = await screen.findByRole("dialog");
    expect(cropDialog).toHaveTextContent(/crop & resize/i);
    const ctx = { clearRect: vi.fn(), drawImage: vi.fn() };
    const canvas = vi.spyOn(HTMLCanvasElement.prototype, "getContext")
      .mockReturnValue(ctx as unknown as CanvasRenderingContext2D);
    const source = await screen.findByAltText("Source preview");
    fireEvent.load(source, { target: { width: 800, height: 400 } });
    expect(screen.getByRole("slider", { name: /crop zoom/i })).toBeVisible();
    fireEvent.click(screen.getByRole("button", { name: "1:1" }));
    const move = screen.getByRole("button", { name: "Move crop right" });
    move.focus();
    fireEvent.keyDown(move, { key: "ArrowRight" });
    expect(ctx.drawImage.mock.lastCall?.[1]).toBe(220);
    fireEvent.click(move);
    expect(ctx.drawImage.mock.lastCall?.[1]).toBe(240);
    canvas.mockRestore();
    expect(upload).not.toHaveBeenCalled();

    await user.click(screen.getByRole("button", { name: /upload original/i }));

    await waitFor(() => {
      expect(from).toHaveBeenCalledWith("diary-media");
      expect(upload).toHaveBeenCalledTimes(1);
    });

    const [uploadedPath, uploadedFile, uploadOpts] = upload.mock.calls[0]!;
    expect(uploadedPath).toMatch(/^user-abc\/entries\/[0-9a-f-]+\.png$/);
    expect(uploadedFile).toBe(photo);
    expect(uploadOpts).toEqual({
      contentType: "image/png",
      upsert: false,
    });

    const previewImg = await screen.findByRole("img");
    expect(previewImg).toHaveAttribute("src", "blob:http://localhost/preview-1");

    const captionInput = screen.getByLabelText(/caption for photo 1/i);
    await user.type(captionInput, "Cinema lobby");

    expect(onValueChange).toHaveBeenLastCalledWith([
      expect.objectContaining({
        storage_path: uploadedPath,
        caption: "Cinema lobby",
      }),
    ]);

    await user.click(screen.getByRole("button", { name: /remove photo 1/i }));

    await waitFor(() => {
      expect(remove).toHaveBeenCalledWith([uploadedPath]);
    });
    expect(screen.queryByRole("img")).not.toBeInTheDocument();
  });

  it("supports single-file poster mode without caption inputs", async () => {
    const upload = vi.fn().mockResolvedValue({ error: null });
    const from = vi.fn(() => ({ upload, remove: vi.fn() }));

    mockCreateClient.mockReturnValue({
      auth: {
        getUser: vi.fn().mockResolvedValue({
          data: { user: { id: "user-abc" } },
          error: null,
        }),
      },
      storage: { from },
    });

    render(<StatefulUploader mode="poster" maxFiles={1} />);

    const input = screen.getByLabelText(/upload poster/i) as HTMLInputElement;
    expect(input.multiple).toBe(false);

    const posterFile = makeFile("poster.webp", "image/webp", 2048);
    fireEvent.change(input, { target: { files: [posterFile] } });

    await screen.findByRole("dialog");
    fireEvent.click(screen.getByRole("button", { name: /upload original/i }));

    await waitFor(() => {
      expect(upload).toHaveBeenCalledTimes(1);
    });
    expect(upload.mock.calls[0]![0]).toMatch(
      /^user-abc\/posters\/[0-9a-f-]+\.webp$/,
    );
    expect(screen.queryByLabelText(/caption/i)).not.toBeInTheDocument();
  });

  it("exposes a direct interactive file input with mobile-compatible image/* accept", () => {
    render(<StatefulUploader mode="entry" />);

    const input = screen.getByLabelText(/upload photos/i) as HTMLInputElement;
    expect(input.accept).toContain("image/*");
    expect(input.className).not.toContain("sr-only");
    expect(input.className).toContain("opacity-0");
  });

  it("resolves MIME type from filename when mobile picker provides empty file.type", async () => {
    const upload = vi.fn().mockResolvedValue({ error: null });
    const from = vi.fn(() => ({ upload, remove: vi.fn() }));

    mockCreateClient.mockReturnValue({
      auth: {
        getUser: vi.fn().mockResolvedValue({
          data: { user: { id: "user-abc" } },
          error: null,
        }),
      },
      storage: { from },
    });

    render(<StatefulUploader mode="entry" />);

    const input = screen.getByLabelText(/upload photos/i) as HTMLInputElement;
    const mobilePhoto = makeFile("IMG_001.JPG", "", 4096);

    fireEvent.change(input, { target: { files: [mobilePhoto] } });

    await screen.findByRole("dialog");
    fireEvent.click(screen.getByRole("button", { name: /upload original/i }));

    await waitFor(() => {
      expect(upload).toHaveBeenCalledTimes(1);
    });

    const [uploadedPath, , uploadOpts] = upload.mock.calls[0]!;
    expect(uploadedPath).toMatch(/^user-abc\/entries\/[0-9a-f-]+\.jpg$/);
    expect(uploadOpts).toEqual({
      contentType: "image/jpeg",
      upsert: false,
    });
  });

  it("keeps ImageCropDialog open on outside pointer events (Android picker dismissal) and uploads multiple files in sequence", async () => {
    const upload = vi.fn().mockResolvedValue({ error: null });
    const from = vi.fn(() => ({ upload, remove: vi.fn() }));
    const onValueChange = vi.fn();

    mockCreateClient.mockReturnValue({
      auth: {
        getUser: vi.fn().mockResolvedValue({
          data: { user: { id: "user-abc" } },
          error: null,
        }),
      },
      storage: { from },
    });

    render(<StatefulUploader mode="entry" onValueChange={onValueChange} />);

    const input = screen.getByLabelText(/upload photos/i) as HTMLInputElement;
    const first = makeFile("first.jpg", "image/jpeg", 2048);
    const second = makeFile("second.jpg", "image/jpeg", 2048);

    fireEvent.change(input, { target: { files: [first, second] } });

    const dialog = await screen.findByRole("dialog");
    expect(dialog).toHaveTextContent("first.jpg");

    // Simulate stray outside pointerdown from Android OS picker closing
    fireEvent.pointerDown(document.body);
    expect(screen.getByRole("dialog")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: /upload original/i }));

    await waitFor(() => {
      expect(screen.getByRole("dialog")).toHaveTextContent("second.jpg");
    });

    fireEvent.click(screen.getByRole("button", { name: /upload original/i }));

    await waitFor(() => {
      expect(upload).toHaveBeenCalledTimes(2);
    });

    const lastItems = onValueChange.mock.calls.at(-1)?.[0] as UploadedPhotoItem[];
    expect(lastItems).toHaveLength(2);
  });
});
