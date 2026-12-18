"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  KeyRound,
  Loader2,
  Save,
  Trash2,
  Upload,
  User as UserIcon,
} from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import type { z } from "zod";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { UserAvatar } from "@/components/user-avatar";
import { authClient } from "@/lib/auth-client";
import { resizeAvatarFile } from "@/lib/avatar-upload";
import {
  changePasswordSchema,
  updateProfileSchema,
} from "@/lib/validations/profile";

type ProfileFormValues = z.infer<typeof updateProfileSchema>;
type PasswordFormValues = z.infer<typeof changePasswordSchema>;

interface ProfileResponse {
  user: {
    id: string;
    name: string;
    email: string;
    image: string | null;
    createdAt: string;
    hasCredentialAccount: boolean;
  };
}

export default function ProfilePage() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [processingAvatar, setProcessingAvatar] = useState(false);

  const { data, isLoading } = useQuery<ProfileResponse>({
    queryKey: ["profile"],
    queryFn: async () => {
      const res = await fetch("/api/profile");
      if (!res.ok) throw new Error("Failed to load profile");
      return res.json();
    },
  });

  const profileForm = useForm<ProfileFormValues>({
    resolver: zodResolver(updateProfileSchema),
    defaultValues: {
      name: "",
      image: "",
    },
  });

  const passwordForm = useForm<PasswordFormValues>({
    resolver: zodResolver(changePasswordSchema),
    defaultValues: {
      currentPassword: "",
      newPassword: "",
      confirmPassword: "",
    },
  });

  useEffect(() => {
    if (data?.user) {
      profileForm.reset({
        name: data.user.name,
        image: data.user.image ?? "",
      });
    }
  }, [data, profileForm]);

  const updateProfileMutation = useMutation({
    mutationFn: async (values: ProfileFormValues) => {
      const res = await fetch("/api/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(values),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Failed to update profile");
      return json;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["profile"] });
      toast.success("Profile updated");
      router.refresh();
    },
    onError: (err: Error) => toast.error(err.message),
  });

  async function handlePasswordSubmit(values: PasswordFormValues) {
    const res = await authClient.changePassword({
      currentPassword: values.currentPassword,
      newPassword: values.newPassword,
      revokeOtherSessions: false,
    });

    if (res.error) {
      toast.error(res.error.message || "Failed to change password");
      return;
    }

    toast.success("Password updated");
    passwordForm.reset();
  }

  async function handleAvatarFileChange(
    event: React.ChangeEvent<HTMLInputElement>
  ) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;

    setProcessingAvatar(true);
    try {
      const resizedDataUrl = await resizeAvatarFile(file, 160);
      profileForm.setValue("image", resizedDataUrl, {
        shouldDirty: true,
        shouldValidate: true,
      });
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Failed to process image"
      );
    } finally {
      setProcessingAvatar(false);
    }
  }

  // eslint-disable-next-line react-hooks/incompatible-library
  const watchedName = profileForm.watch("name");
  const watchedImage = profileForm.watch("image");

  if (isLoading || !data) {
    return (
      <div className="mx-auto w-full max-w-2xl space-y-6 p-6 sm:p-8">
        <Skeleton className="h-8 w-40" />
        <Skeleton className="h-64 rounded-xl" />
      </div>
    );
  }

  return (
    <div className="mx-auto w-full max-w-2xl space-y-6 p-6 sm:p-8">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Profile</h1>
        <p className="text-sm text-muted-foreground">
          Manage your display name, avatar, and account credentials.
        </p>
      </div>

      <Card className="border-border/80">
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <UserIcon className="size-4" />
            Personal Information
          </CardTitle>
          <CardDescription>
            Visible to teammates across all workspaces you belong to.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form
            onSubmit={profileForm.handleSubmit((values) =>
              updateProfileMutation.mutate(values)
            )}
            className="space-y-4"
          >
            <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex items-center gap-4">
                <UserAvatar
                  name={watchedName || data.user.name}
                  image={watchedImage || null}
                  size="lg"
                />
                <div className="text-xs text-muted-foreground">
                  <p className="font-medium text-foreground">
                    {data.user.email}
                  </p>
                  <p>
                    Joined{" "}
                    {new Date(data.user.createdAt).toLocaleDateString("en-US", {
                      month: "short",
                      day: "numeric",
                      year: "numeric",
                    })}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2">
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  className="hidden"
                  onChange={handleAvatarFileChange}
                />
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={processingAvatar}
                  onClick={() => fileInputRef.current?.click()}
                >
                  {processingAvatar ? (
                    <Loader2 className="mr-1.5 size-3.5 animate-spin" />
                  ) : (
                    <Upload className="mr-1.5 size-3.5" />
                  )}
                  Upload Photo
                </Button>
                {watchedImage && (
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    className="text-muted-foreground hover:text-destructive"
                    disabled={processingAvatar}
                    onClick={() =>
                      profileForm.setValue("image", "", {
                        shouldDirty: true,
                        shouldValidate: true,
                      })
                    }
                  >
                    <Trash2 className="mr-1 size-3.5" />
                    Remove
                  </Button>
                )}
              </div>
            </div>

            <p className="text-xs text-muted-foreground">
              PNG, JPG, or WebP up to 5 MB. Automatically center-cropped and
              resized to 160×160.
            </p>

            {profileForm.formState.errors.image && (
              <p className="text-xs text-destructive">
                {profileForm.formState.errors.image.message}
              </p>
            )}

            <div className="space-y-1.5">
              <Label htmlFor="profile-name">Display Name</Label>
              <Input id="profile-name" {...profileForm.register("name")} />
              {profileForm.formState.errors.name && (
                <p className="text-xs text-destructive">
                  {profileForm.formState.errors.name.message}
                </p>
              )}
            </div>

            <div className="flex justify-end">
              <Button
                type="submit"
                disabled={updateProfileMutation.isPending || processingAvatar}
              >
                {updateProfileMutation.isPending ? (
                  <Loader2 className="mr-2 size-4 animate-spin" />
                ) : (
                  <Save className="mr-2 size-4" />
                )}
                Save Changes
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>

      {data.user.hasCredentialAccount && (
        <Card className="border-border/80">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <KeyRound className="size-4" />
              Change Password
            </CardTitle>
            <CardDescription>
              Update your password for email &amp; password sign-in.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form
              onSubmit={passwordForm.handleSubmit(handlePasswordSubmit)}
              className="space-y-4"
            >
              <div className="space-y-1.5">
                <Label htmlFor="current-password">Current Password</Label>
                <Input
                  id="current-password"
                  type="password"
                  {...passwordForm.register("currentPassword")}
                />
                {passwordForm.formState.errors.currentPassword && (
                  <p className="text-xs text-destructive">
                    {passwordForm.formState.errors.currentPassword.message}
                  </p>
                )}
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="new-password">New Password</Label>
                <Input
                  id="new-password"
                  type="password"
                  {...passwordForm.register("newPassword")}
                />
                {passwordForm.formState.errors.newPassword && (
                  <p className="text-xs text-destructive">
                    {passwordForm.formState.errors.newPassword.message}
                  </p>
                )}
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="confirm-password">Confirm New Password</Label>
                <Input
                  id="confirm-password"
                  type="password"
                  {...passwordForm.register("confirmPassword")}
                />
                {passwordForm.formState.errors.confirmPassword && (
                  <p className="text-xs text-destructive">
                    {passwordForm.formState.errors.confirmPassword.message}
                  </p>
                )}
              </div>

              <div className="flex justify-end">
                <Button
                  type="submit"
                  variant="outline"
                  disabled={passwordForm.formState.isSubmitting}
                >
                  {passwordForm.formState.isSubmitting ? (
                    <Loader2 className="mr-2 size-4 animate-spin" />
                  ) : null}
                  Update Password
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
