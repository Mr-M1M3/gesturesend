export function debounce_async(
  fn: () => Promise<unknown>,
  this_arg: unknown,
  window: number,
) {
  let timeOut: ReturnType<typeof setTimeout> | undefined = undefined;
  // return async () => {
  //   clearTimeout(timeOut);
  //   timeOut = setTimeout(async () => {
  //     await fn();
  //   }, window);
  // }
  return () => {
    clearTimeout(timeOut);
    return new Promise((acc, rej) => {
      timeOut = setTimeout(() => {
        fn.call(this_arg)
          .then((d) => acc(d))
          .catch((e) => rej(e));
      }, window);
    });
  };
}
