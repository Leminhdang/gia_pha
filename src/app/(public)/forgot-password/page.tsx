import AuthPage from "@/components/auth-page";
export default function Page({
  searchParams,
}: {
  searchParams: Promise<Record<string, string>>;
}) {
  return (
    <AuthPage
      params={Promise.resolve({ auth: "forgot-password" })}
      searchParams={searchParams}
    />
  );
}
