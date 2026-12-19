// Single-request HTTP replica for the isolated last-byte experiment.
// Use run_pair.py to select the role and control the open response.
#define _POSIX_C_SOURCE 200809L
#include <arpa/inet.h>
#include <errno.h>
#include <signal.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <strings.h>
#include <unistd.h>

static void write_all(int fd, const void *data, size_t size) {
    const unsigned char *p = data;
    while (size) {
        ssize_t n = write(fd, p, size);
        if (n < 0 && errno == EINTR) continue;
        if (n <= 0) { perror("write"); exit(1); }
        p += n;
        size -= (size_t)n;
    }
}

int main(int argc, char **argv) {
    if (argc != 2 || (strcmp(argv[1],"A") && strcmp(argv[1],"B") &&
        strcmp(argv[1],"changed")))
        return 2;
    const int first = !strcmp(argv[1], "A");
    const int changed = !strcmp(argv[1], "changed");
    const char *tag = changed ? "\"rook-v2\"" : "\"knight-v1\"";
    unsigned char piece[] = {0xe2, 0x99, changed ? 0x9c : 0x9e};
    alarm(60);
    int listener = socket(AF_INET, SOCK_STREAM, 0);
    struct sockaddr_in addr = {.sin_family=AF_INET, .sin_port=0};
    socklen_t len = sizeof(addr);
    int one = 1;
    if (listener < 0 ||
        setsockopt(listener, SOL_SOCKET, SO_REUSEADDR, &one, sizeof(one)) ||
        inet_pton(AF_INET, "127.0.0.1", &addr.sin_addr) != 1 ||
        bind(listener, (struct sockaddr *)&addr, len) || listen(listener, 1) ||
        getsockname(listener, (struct sockaddr *)&addr, &len)) {
        perror("listen"); return 1;
    }
    printf("%u\n", (unsigned)ntohs(addr.sin_port));
    fflush(stdout);
    int conn = accept(listener, NULL, NULL);
    if (conn < 0) { perror("accept"); return 1; }
    char request[4096] = {0};
    size_t used = 0;
    while (!strstr(request, "\r\n\r\n")) {
        ssize_t n = read(conn, request + used, sizeof(request) - 1 - used);
        if (n <= 0) return 1;
        used += (size_t)n;
    }
    char *save = NULL;
    char *line = strtok_r(request, "\r\n", &save);
    if (!line || strcmp(line, "GET /piece HTTP/1.1")) return 1;
    int range = 0, valid = 0;
    while ((line = strtok_r(NULL, "\r\n", &save))) {
        if (!strcasecmp(line, "Range: bytes=2-")) range = 1;
        if (!strncasecmp(line, "If-Range: ", 10) && !strcmp(line+10, tag)) valid = 1;
    }
    const int partial = !first && range && valid;
    char headers[512];
    int n = snprintf(headers, sizeof(headers),
        "HTTP/1.1 %s\r\nConnection: close\r\nContent-Length: %d\r\n"
        "Content-Type: application/octet-stream\r\nAccept-Ranges: bytes\r\n"
        "Cache-Control: no-store\r\nETag: %s\r\nX-Replica: %s\r\n%s\r\n",
        partial ? "206 Partial Content" : "200 OK", partial ? 1 : 3,
        tag, first ? "A" : "B", partial ? "Content-Range: bytes 2-2/3\r\n" : "");
    if (n <= 0 || (size_t)n >= sizeof(headers)) return 1;
    write_all(conn, headers, (size_t)n);
    if (first) {
        write_all(conn, piece, 2);
        if (getchar() != 'D') return 1;
        close(listener);
        write_all(conn, piece+2, 1);
    } else {
        close(listener);
        write_all(conn, piece+(partial ? 2 : 0), partial ? 1 : 3);
    }
    close(conn);
    return 0;
}
