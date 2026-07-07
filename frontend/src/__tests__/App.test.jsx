import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { describe, it, expect, vi, beforeEach } from "vitest";
import App from "../App";
import * as api from "../api";

describe("CloudForge deployment form", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it("renders the form fields", () => {
    render(<App />);
    expect(screen.getByText(/CloudForge/i)).toBeInTheDocument();
    expect(screen.getByPlaceholderText(/my-payments-service/i)).toBeInTheDocument();
  });

  it("shows a validation error for an invalid app name", () => {
    render(<App />);
    fireEvent.change(screen.getByPlaceholderText(/my-payments-service/i), {
      target: { value: "Invalid_Name!" },
    });
    fireEvent.click(screen.getByText("Deploy"));
    expect(
      screen.getByText(/Lowercase letters, numbers, and hyphens only/i)
    ).toBeInTheDocument();
  });

  it("submits successfully with a valid app name", async () => {
    vi.spyOn(api, "createDeployment").mockResolvedValue({
      message: "Deployment pipeline triggered for 'my-app' in dev.",
    });
    vi.spyOn(api, "getDeploymentStatus").mockResolvedValue({
      workflow_status: "queued",
      workflow_conclusion: null,
      html_url: null,
    });

    render(<App />);
    fireEvent.change(screen.getByPlaceholderText(/my-payments-service/i), {
      target: { value: "my-app" },
    });
    fireEvent.click(screen.getByText("Deploy"));

    await waitFor(() =>
      expect(screen.getByText(/Deployment pipeline triggered/i)).toBeInTheDocument()
    );
  });
});
