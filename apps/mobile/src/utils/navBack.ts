type AppRouter = ReturnType<typeof import('expo-router').useRouter>;

export function navBack(router: AppRouter): void {
  if (router.canGoBack()) router.back();
  else router.replace('/');
}
