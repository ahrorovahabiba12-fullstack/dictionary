import axios from "axios";

const axiosClient = axios.create({
    baseURL: import.meta.env.VITE_API_URL,
    withCredentials: true,
});

axiosClient.interceptors.response.use(
    (response) => response,
    (error) => {
        const originalRequest = error.config as
            | (typeof error.config & { _retry?: boolean })
            | undefined;

        const authEndpoints = [
            "/auth/signin",
            "/auth/refresh",
            "/auth/signout",
        ];

        const isAuthEndpoint = authEndpoints.some((endpoint) =>
            originalRequest?.url?.includes(endpoint)
        );

        if (
            error.response?.status === 401 &&
            originalRequest &&
            !originalRequest._retry &&
            !isAuthEndpoint
        ) {
            originalRequest._retry = true;

            return axiosClient.post("/auth/refresh")
                .then(() => axiosClient(originalRequest))
                .catch((refreshError) => {
                    localStorage.removeItem("isAuthenticated");
                    localStorage.removeItem("role");
                    window.location.assign("/");
                    return Promise.reject(refreshError);
                });
        }

        return Promise.reject(error);
    }
);

export default axiosClient;
