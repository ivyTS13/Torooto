using System.Net;
using System.Net.Sockets;
using System.Security.Cryptography;
using System.Text;

namespace TorootoASP.Extensions;

public static class IpPrivacyHelper
{
    public static (string IpHash, string IpPreview) ExtractIpIdentity(HttpContext context)
    {
        var rawIp = context.Connection.RemoteIpAddress?.ToString();
        var normalized = string.IsNullOrWhiteSpace(rawIp) ? "unknown" : rawIp.Trim();
        var ipHash = Convert.ToHexString(SHA256.HashData(Encoding.UTF8.GetBytes(normalized))).ToLowerInvariant();
        var ipPreview = MaskIpAddress(context.Connection.RemoteIpAddress, normalized);
        return (ipHash, ipPreview);
    }

    public static string MaskIpAddress(IPAddress? address, string fallbackRaw)
    {
        if (address is null)
            return "unknown";

        if (address.IsIPv4MappedToIPv6)
        {
            address = address.MapToIPv4();
        }

        if (IPAddress.IsLoopback(address))
        {
            return address.AddressFamily == AddressFamily.InterNetwork
                ? "127.0.0.x (local)"
                : "::1 (local)";
        }

        if (address.AddressFamily == AddressFamily.InterNetwork)
        {
            var bytes = address.GetAddressBytes();
            return $"{bytes[0]}.{bytes[1]}.{bytes[2]}.x";
        }

        if (address.AddressFamily == AddressFamily.InterNetworkV6)
        {
            var parts = address.ToString().Split(':', StringSplitOptions.RemoveEmptyEntries);
            var prefix = string.Join(':', parts.Take(3));
            return string.IsNullOrEmpty(prefix) ? "ipv6:*" : $"{prefix}::*";
        }

        return string.IsNullOrWhiteSpace(fallbackRaw) ? "unknown" : fallbackRaw;
    }
}
