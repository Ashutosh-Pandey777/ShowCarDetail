using System.Text.Json.Nodes;
using LocalApi.Data;
using LocalApi.Models;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
namespace LocalApi.Controllers;
[ApiController]
[Route("api/entities/{entity}")]
public class EntitiesController(AppDbContext db) : ControllerBase
{
    private static readonly HashSet<string> Allowed = new(StringComparer.OrdinalIgnoreCase)
    {
        "Car",
        "Brand",
        "GalleryImage",
        "Bike",
        "BikeGalleryImage",
        "Scooter",
        "ScooterGalleryImage",
        "ElectricVehicle",
        "ElectricVehicleGalleryImage",
        "CommercialVehicle",
        "CommercialVehicleGalleryImage",
        "Visit",
        "Review",
        "User",
        "Contact",
        "News"
    };
    [HttpGet][AllowAnonymous]
    public async Task<IActionResult> List(string entity,[FromQuery]string? sort=null,[FromQuery]int limit=100,[FromQuery]string? filter=null)
    {
        if(!Allowed.Contains(entity))return NotFound();
        var rows=await db.EntityRecords.Where(x=>x.EntityType==entity).ToListAsync();
        var parsed=rows.Select(ToNode).Where(x=>Matches(x,filter)).ToList();
        if(!string.IsNullOrWhiteSpace(sort)){var desc=sort.StartsWith('-');var field=sort.TrimStart('-');parsed=(desc?parsed.OrderByDescending(x=>SortValue(x,field)):parsed.OrderBy(x=>SortValue(x,field))).ToList();}
        return Ok(parsed.Take(Math.Clamp(limit,1,500)));
    }
    [HttpGet("{id:guid}")][AllowAnonymous]
    public async Task<IActionResult> Get(string entity,Guid id){if(!Allowed.Contains(entity))return NotFound();var row=await db.EntityRecords.FirstOrDefaultAsync(x=>x.EntityType==entity&&x.Id==id);return row is null?NotFound():Ok(ToNode(row));}
    [HttpPost][AllowAnonymous]
    public async Task<IActionResult> Create(string entity,[FromBody]JsonObject data)
    {
        if(!Allowed.Contains(entity))return NotFound();
        if(!PublicCreate.Contains(entity)&&!User.IsInRole("admin"))return Forbid();
        var now=DateTime.UtcNow;var id=Guid.NewGuid();var node=data.DeepClone().AsObject();
        if(entity.Equals("Review",StringComparison.OrdinalIgnoreCase))
        {
            var author=node["author"]?.ToString()?.Trim()??"";
            var carName=node["car_name"]?.ToString()?.Trim()??"";
            var title=node["title"]?.ToString()?.Trim()??"";
            var body=node["body"]?.ToString()?.Trim()??"";
            if(string.IsNullOrWhiteSpace(author)||string.IsNullOrWhiteSpace(carName)||string.IsNullOrWhiteSpace(title)||body.Split(' ',StringSplitOptions.RemoveEmptyEntries).Length<30)
                return BadRequest(new{message="Name, car, review title and at least 30 words are required."});
            if(!int.TryParse(node["rating"]?.ToString(),out var rating)||rating<1||rating>5)
                return BadRequest(new{message="A rating between 1 and 5 is required."});
            node["type"]="User";
            node["status"]="Published";
        }
        node["id"]=id.ToString();node["created_date"]=now.ToString("O");node["updated_date"]=now.ToString("O");
        var row=new EntityRecord{Id=id,EntityType=entity,Data=node.ToJsonString(),CreatedDate=now,UpdatedDate=now};db.EntityRecords.Add(row);await db.SaveChangesAsync();return Ok(ToNode(row));
    }
    [HttpPut("{id:guid}")][Authorize(Roles="admin")]
    public async Task<IActionResult> Update(string entity,Guid id,[FromBody]JsonObject data)
    {
        if(!Allowed.Contains(entity))return NotFound();var row=await db.EntityRecords.FirstOrDefaultAsync(x=>x.EntityType==entity&&x.Id==id);if(row is null)return NotFound();
        var node=JsonNode.Parse(row.Data)?.AsObject()??new JsonObject();foreach(var kv in data)node[kv.Key]=kv.Value?.DeepClone();node["id"]=id.ToString();node["created_date"]=row.CreatedDate.ToString("O");node["updated_date"]=DateTime.UtcNow.ToString("O");row.Data=node.ToJsonString();row.UpdatedDate=DateTime.UtcNow;await db.SaveChangesAsync();return Ok(ToNode(row));
    }
    [HttpDelete("{id:guid}")][Authorize(Roles="admin")]
    public async Task<IActionResult> Delete(string entity,Guid id){if(!Allowed.Contains(entity))return NotFound();var row=await db.EntityRecords.FirstOrDefaultAsync(x=>x.EntityType==entity&&x.Id==id);if(row is null)return NotFound();db.EntityRecords.Remove(row);await db.SaveChangesAsync();return NoContent();}
    private static readonly HashSet<string> PublicCreate=new(StringComparer.OrdinalIgnoreCase){"Contact","Visit","Review"};
    private static JsonObject ToNode(EntityRecord r){var n=JsonNode.Parse(r.Data)?.AsObject()??new JsonObject();n["id"]=r.Id.ToString();n["created_date"]=r.CreatedDate.ToString("O");n["updated_date"]=r.UpdatedDate.ToString("O");return n;}
    private static bool Matches(JsonObject x,string? filter){if(string.IsNullOrWhiteSpace(filter))return true;try{var f=JsonNode.Parse(filter)?.AsObject();if(f is null)return true;foreach(var kv in f)if(!JsonNode.DeepEquals(x[kv.Key],kv.Value))return false;return true;}catch{return true;}}
    private static string SortValue(JsonObject x,string field)=>x[field]?.ToJsonString()??"";
}
