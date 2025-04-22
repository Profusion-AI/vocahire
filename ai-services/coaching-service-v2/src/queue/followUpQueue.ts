const followUpQueue = {
  process: (fn: any) => {
    console.log("Stub: followUpQueue.process called");
    const dummyJob = { data: "dummy" };
    fn(dummyJob);
  }
};
export default followUpQueue;